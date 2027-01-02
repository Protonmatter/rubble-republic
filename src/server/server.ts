import {SITE_COUNT} from '../content/sites.ts';
import {HEROES} from '../content/heroes.ts';
import { PARTIES,workshop } from '../content/break.ts';
// Lobby and relay server. Never runs the game. One process, one port: static client, /healthz and WebSocket.
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { join, normalize, extname, resolve, sep } from 'node:path';
import { randomInt } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { validRoomPassword, PASSWORD_HELP, IDLE_MS, IDLE_SWEEP_MS, MAX_CTRL, MAX_SNAP, PORT, PROTOCOL, clean, readInput, type Ballot, type RoomInfo, type ToClient, type ToServer } from '../net/protocol.ts';
import type { Cmd } from '../sim/step.ts';

const LOG = 1800, RATE = 260, JOIN_MS = 20000;
const UNSEATED_MS = 45000, SOLO_MS = 60000;
const BACKLOG = 2 * MAX_SNAP;
function send(ws: WebSocket, data: string | Buffer): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  // Input frames cannot be skipped. Disconnect a slow consumer for a clean rejoin.
  if (ws.bufferedAmount >= BACKLOG) return ws.terminate();
  ws.send(data);
}
interface Peer { joined?:number; pick?:Ballot; ws: WebSocket; room: Room | null; slot: number; name: string; tokens: number; at: number; lastIn: number; playing: boolean; hero: string; hat: number; tries: number; joinAt: number }
interface Room { grid?:string; code: string; name: string; pub: boolean; pass: string; peers: (Peer | null)[]; host: number; max: number; last: number[]; log: [number, number, number][]; cmds: [number, Cmd][]; hashes: Map<number, Map<number, number>>; m: number; resync: Map<number, number>; asked: Map<number, number> }
export interface ServerOptions { port?: number; host?: string; dir?: string; maxRooms?: number; quiet?: boolean }
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.css': 'text/css', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };

export function startServer(o: ServerOptions = {}): Promise<{ port: number; close(): Promise<void>; http: Server; rooms: Map<string, Room> }> {
  if (o.maxRooms !== undefined && (!Number.isSafeInteger(o.maxRooms) || o.maxRooms < 1))
    return Promise.reject(new RangeError('RR_ROOMS must be a positive integer.'));
  if (o.port !== undefined && (!Number.isInteger(o.port) || o.port < 0 || o.port > 65535))
    return Promise.reject(new RangeError('RR_PORT must be an integer from 0 to 65535.'));
  const rooms = new Map<string, Room>(), peers = new Set<Peer>(), log = (...a: unknown[]) => { if (!o.quiet) console.log(new Date().toISOString(), ...a); };
  const root = resolve(o.dir ?? '.');
  const http = createServer(async (q, r) => {
    const path = decodeURIComponentSafe((q.url ?? '/').split('?')[0]);
    if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405, { allow: 'GET, HEAD' }); r.end(); return; }
    if (path === '/healthz') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...peers].filter((p) => p.room).length })); return; }
    const file = resolve(join(root, normalize(path === '/' ? '/index.html' : path)));
    if (!o.dir || path === null || (file !== root && !file.startsWith(root + sep))) { r.writeHead(404); r.end('Not found'); return; }
    try { const d = await readFile(file); r.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' }); r.end(q.method === 'HEAD' ? undefined : d); } catch { r.writeHead(404); r.end('Not found'); }
  });
  const wss = new WebSocketServer({ server: http, maxPayload: MAX_SNAP, perMessageDeflate: { threshold: 2048 } });
  const tell = (p: Peer | null | undefined, m: ToClient) => { if (p) send(p.ws, JSON.stringify(m)); };
  const all = (r: Room, m: ToClient) => { for (const p of r.peers) tell(p, m); };
  const crew=(r:Room)=>r.peers.slice(0,4);
  const lobby=(r:Room)=>all(r,{t:'lobby',grid:r.grid,picks:crew(r).map(q=>q?.pick??null)});
  const names = (r: Room) => r.peers.map((p) => p?.name ?? '');
  const list = (): RoomInfo[] => [...rooms.values()].filter((r) => r.pub).slice(0, 60).map((r) => ({ code: r.code, name: r.name, n: crew(r).filter(Boolean).length, viewers:r.peers.slice(4).filter(Boolean).length,v:PROTOCOL,lock: !!r.pass, m: r.m }));
  const cmd = (r: Room, tick: number, c: Cmd) => { r.cmds.push([tick, c]); for (const [k, v] of r.asked) r.asked.set(k, Math.min(v, tick)); if (r.cmds.length > 200) r.cmds.shift(); all(r, { t: 'cmd', tick, cmd: c }); };
  const askSnap = (r: Room, to: number) => {
    if (to === r.host) return;
    r.asked.set(to, Infinity);
    tell(r.peers[r.host], { t: 'needsnap', to });
  };

  function drop(p: Peer): void {
    const r = p.room; if (!r) return;
    p.room = null; r.peers[p.slot] = null;p.pick=undefined; p.joined=undefined; p.joinAt=Date.now();
    r.asked.delete(p.slot);r.resync.delete(p.slot);
    for(const h of r.hashes.values())h.delete(p.slot);
    if (!r.peers.some(Boolean)) { rooms.delete(r.code); log('room closed', rooms.size, 'rooms'); return; }
    if (p.playing&&p.slot<4) cmd(r, r.last[p.slot] + 1, { c: 'leave', slot: p.slot });
    if (r.host === p.slot) {
      r.host = crew(r).findIndex(q => q?.playing);
      if (r.host < 0) {
        for (const q of r.peers) if (q) {
          tell(q, { t: 'err', m: 'The last player left the room.' });
          q.room = null;
          q.ws.close(1000, 'Room ended');
        }
        rooms.delete(r.code);
        return;
      }
      // The new leader is the reference for every outstanding join and repair.
      r.asked.delete(r.host);
      r.resync.delete(r.host);
      for (const slot of r.asked.keys()) askSnap(r, slot);
    }
    all(r, { t: 'names', names: names(r), host: r.host });
    lobby(r);log('left', 'slot', p.slot);
  }

  function control(p: Peer, m: ToServer): void {
    const r = p.room;
    switch (m.t) {
      case 'list': return tell(p, { t: 'rooms', rooms: list() });
      case 'ping': if(p.slot>=4)p.lastIn=Date.now();return tell(p, { t: 'pong', c: Number(m.c) || 0 });
      case 'create': {
        if (r) return tell(p, { t: 'err', m: 'Already in a room.' });
        if (m.v !== PROTOCOL) return tell(p, { t: 'err', m: 'Version mismatch. Update the game.' });
        if (!validRoomPassword(m.pass)) return tell(p, { t: 'err', m: PASSWORD_HELP });
        if (rooms.size >= (o.maxRooms ?? 200)) return tell(p, { t: 'err', m: 'This server is full.' });
        let code = ''; do code = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(code));
        if (!Number.isSafeInteger(m.tick) || m.tick < 0 || m.tick > 0x7fffffff)
          return tell(p, { t: 'err', m: 'Invalid starting tick.' });
        const tick = m.tick;
        const n: Room = { code, name: clean(m.room, 24) || 'Rubble room', pub: !!m.pub, pass: clean(m.pass, 24), peers: [p, null, null, null,null,null], host: 0, max: tick, last: [tick, 0, 0, 0], log: [], cmds: [], hashes: new Map(), m: Number(m.m) | 0, resync: new Map(), asked: new Map() };
        rooms.set(code, n); p.room = n; p.slot = 0; p.playing = true; p.name = clean(m.name, 14) || 'Digger'; p.lastIn = Date.now();
        log('room opened', rooms.size, 'rooms'); return tell(p, { t: 'joined', code, slot: 0, host: 0, names: names(n), fresh: true });
      }
      case 'join': {
        if (r) return tell(p, { t: 'err', m: 'Already in a room.' });
        if (m.v !== PROTOCOL) return tell(p, { t: 'err', m: 'Version mismatch. Update the game.' });
        const n = rooms.get(clean(m.code, 5).toUpperCase());
        if (!n) return tell(p, { t: 'err', m: 'No room with that code.' });
        if (n.pass && n.pass !== m.pass) { if (++p.tries > 5) p.ws.close(1008, 'Too many tries'); return tell(p, { t: 'err', m: 'Wrong password.' }); }
        const slot = n.peers.findIndex((q,i) => !q && (i>=4)===!!m.watch); if (slot < 0) return tell(p, { t: 'err', reason: 'full', m: 'That room is full.' });
        p.room = n; p.slot = slot; p.playing = false; p.name = clean(m.name, 14) || 'Digger'; p.hero = clean(m.hero, 12); p.hat = Number(m.hat) | 0; p.joinAt = Date.now(); n.peers[slot] = p;
        tell(p, { t: 'joined', code: n.code, slot, host: n.host, names: names(n), fresh: false }); all(n, { t: 'names', names: names(n), host: n.host }); askSnap(n, slot);lobby(n);
        return log('joined', 'slot', p.slot);
      }
      case 'snap': {
        if (!r || !p.playing || p.slot !== r.host || !r.asked.has(m.to) ||
            !Number.isInteger(m.tick) || m.tick < 0 || typeof m.state !== 'string') return;
        const to = Number(m.to) | 0, q = r.peers[to], tick = Number(m.tick) | 0; if (!q || q === p) return;
        if (q.playing && !r.resync.has(to)) return;
        // A command sent while this snapshot was on its way may belong inside it. Then the snapshot is too old to use.
        if (tick >= (r.asked.get(to) ?? Infinity)) return askSnap(r, to);
        r.asked.delete(to); const re = r.resync.delete(to);
        return tell(q, { t: 'snap', tick, state: m.state, log: r.log.filter((e) => e[1] > tick), cmds: r.cmds.filter((e) => e[0] > tick), resync: re });
      }
      case 'ready': {
        if (!r || p.playing || r.asked.has(p.slot)) return;
        p.playing = true; p.lastIn = Date.now(); if(p.slot>=4)return; const tick = Math.max(r.max+24,r.last[p.slot]+2);p.joined=tick; r.last[p.slot] = tick - 1;
        return cmd(r, tick, { c: 'join', slot: p.slot, hero: p.hero, hat: p.hat });
      }
      case 'share': {
        if(!r||p.slot!==r.host||r.m!==0||typeof m.grid!=='string'||m.grid.length!==336)return;
        try{r.grid=workshop(m.grid).grid}
        catch{return tell(p,{t:'err',m:'Check the blueprint before sharing.'})}
        for(const q of crew(r))if(q?.pick)q.pick.ready=false;
        return lobby(r);
      }
      case 'uniform': {
        if(!r||!p.playing||p.slot>=4||!Array.isArray(m.ids)||m.ids.length>HEROES.length)return;
        const ids=HEROES.filter(h=>m.ids.includes(h.id)).map(h=>h.id).join(',');
        const kits=typeof m.kits==='string'&&m.kits.length===HEROES.length&&/^[1-5a-c]+$/.test(m.kits)?m.kits:undefined;
        return cmd(r,Math.max(r.max+8,...r.last)+2,{c:'outfit',slot:p.slot,ids,kits,joined:p.joined});
      }
      case 'promote': {
        if(!r||!p.playing||p.slot<4||r.m!==0||r.asked.has(p.slot))return;
        const slot=crew(r).findIndex(q=>!q);
        if(slot<0)return tell(p,{t:'err',m:'No free seat. Keep watching.'});
        r.peers[p.slot]=null;
        r.resync.delete(p.slot);
        for(const h of r.hashes.values())h.delete(p.slot);
        p.slot=slot;p.pick=undefined;r.peers[slot]=p;p.lastIn=Date.now();
        tell(p,{t:'joined',code:r.code,slot,host:r.host,names:names(r),fresh:false});
        all(r,{t:'names',names:names(r),host:r.host});
        const tick=Math.max(r.max+24,r.last[slot]+2);
        p.joined=tick;r.last[slot]=tick-1;
        cmd(r,tick,{c:'join',slot,hero:p.hero,hat:p.hat});
        return lobby(r);
      }
      case 'ballot': {
        if(!r||p.slot>=4||!p.playing||!m.pick)return;
        const {m:id,diff,hero,ready}=m.pick;
        if(!Number.isInteger(id)||id<1||id>SITE_COUNT||![0,1,2].includes(diff))return;
        const op=m.pick.op??'campaign';
        if(!['campaign','weekly','port','plus',...PARTIES,'evening',...(r.grid?['studio']:[])].includes(op))return;
        if(p.slot===r.host && p.pick && (p.pick.op!==op||p.pick.m!==id||p.pick.diff!==diff)){
          for(const q of crew(r))if(q?.pick)q.pick.ready=false;
        }
        p.pick={m:id,diff,op,hero:clean(hero,14),ready:ready===true};lobby(r);return;
      }
      case 'remove': {
        if(!r||p.slot!==r.host||m.slot===p.slot||!Number.isInteger(m.slot))return;
        const target=r.peers[m.slot];if(!target)return;
        tell(target,{t:'err',m:'Removed by the room host.'});
        drop(target);target.ws.close(1000,'Removed');return;
      }
      case 'dispatch': {
        if(!r||p.slot!==r.host)return;
        const team=crew(r).filter((q):q is Peer=>!!q);
        if(team.some(q=>!q.playing||!q.pick?.ready))return tell(p,{t:'err',m:'Waiting for everyone to ready up.'});
        // The host breaks equal votes. Remaining ties use lowest seat.
        const choose=<K extends 'm'|'diff'|'op'>(key:K)=>{
          const votes=team.map(q=>q.pick![key]);
          const count=(v:Ballot[K])=>votes.filter(n=>n===v).length;
          return [p.pick![key],...votes].sort((a,b)=>count(b)-count(a))[0];
        };
        cmd(r,Math.max(r.max+8,...r.last)+1,{c:'dispatch',m:choose('m'),diff:choose('diff'),op:choose('op'),grid:r.grid,week:Date.now(),heroes:crew(r).map(q=>q?.pick?.hero??'')});
        for(const q of team)q.pick={...q.pick!,ready:false};
        lobby(r);return;
      }
      case 'hash': {
        if (!r || !p.playing || !Number.isSafeInteger(m.tick) || m.tick < 0 ||
            m.tick < r.max - 1200 || m.tick > r.max + 400) return;
        const tick = m.tick;
        const h = r.hashes.get(tick) ?? new Map<number, number>(); h.set(p.slot, Number(m.h) >>> 0); r.hashes.set(tick, h);
        for (const k of r.hashes.keys()) if (k < r.max - 1200) r.hashes.delete(k);
        const ref = h.get(r.host); if (ref === undefined) return;
        for (const [slot, v] of h) if (v !== ref && r.peers[slot]?.playing && !(Date.now() - (r.resync.get(slot) ?? 0) < 3000)) { log('desync', 'slot', slot, 'tick', tick); r.resync.set(slot, Date.now()); askSnap(r, slot); }
        return;
      }
      case 'cmd': {
        if (!r || p.slot !== r.host || !p.playing) return;
        const c = m.cmd;
        if(c?.c==='party'&&PARTIES.includes(c.id))return cmd(r,Math.max(r.max+8,...r.last)+1,{c:'party',id:c.id});
        if (c?.c === 'go') return cmd(r, r.max + 8, { c: 'go', m: Math.max(0, Math.min(SITE_COUNT, Number(c.m) | 0)) }); if (c?.c === 'retry') return cmd(r, r.max + 8, { c: 'retry' }); return;
      }
      case 'chat': { const t = clean(m.m, 80); if (r && t) all(r, { t: 'chat', slot: p.slot, m: t }); return; }
      case 'info': if (r && p.slot === r.host) r.m = Number(m.m) | 0; return;
      case 'leave': return drop(p);
    }
  }

  wss.on('connection', (ws) => {
    if (peers.size >= 1000) return ws.close(1013, 'Busy');
    const p: Peer = { ws, room: null, slot: -1, name: '', tokens: RATE, at: Date.now(), lastIn: Date.now(), playing: false, hero: '', hat: 0, tries: 0, joinAt: Date.now() }; peers.add(p);
    ws.on('error', () => ws.terminate());
    ws.on('close', () => { drop(p); peers.delete(p); });
    ws.on('message', (d, bin) => {
      const t = Date.now(); p.tokens = Math.min(RATE, p.tokens + ((t - p.at) / 1000) * RATE); p.at = t; if (--p.tokens < 0) return ws.close(1008, 'Too many messages');
      const buf = d as Buffer;
      try {
        if (bin) {
          const r = p.room, f = readInput(buf); if (!r || !p.playing || p.slot>=4 || !f) return;
          if (f.first !== r.last[p.slot] + 1 || f.first + f.bits.length > r.max + 400) return; // Gaps or runaway ticks are never valid.
          p.lastIn = t; buf[1] = p.slot; r.last[p.slot] = f.first + f.bits.length - 1; r.max = Math.max(r.max, r.last[p.slot]);
          f.bits.forEach((b, i) => r.log.push([p.slot, f.first + i, b])); if (r.log.length > LOG * 4) r.log.splice(0, r.log.length - LOG * 3);
          for (const q of r.peers) if (q && q !== p) send(q.ws, buf);
          return;
        }
        const s = buf.toString('utf8'); if (s.length > MAX_CTRL && !s.startsWith('{"t":"snap"')) return ws.close(1009, 'Too large');
        const m = JSON.parse(s); if (m && typeof m === 'object' && typeof m.t === 'string') control(p, m);
      } catch { ws.close(1007, 'Bad message'); }
    });
  });
  const timer = setInterval(() => {
    const t = Date.now();
    for (const p of peers) {
      if (!p.room && t - p.joinAt > UNSEATED_MS) p.ws.terminate();
    }
    for (const r of rooms.values()) {
      // A silent player can stall everyone's inputs at the rollback limit.
      // Expire the furthest-behind seat first and let the others resume.
      const active = crew(r).filter((p): p is Peer => !!p?.playing);
      const stalled = active.length > 1 ? active
        .filter(p => t - p.lastIn > IDLE_MS)
        .sort((a, b) => r.last[a.slot] - r.last[b.slot] || a.lastIn - b.lastIn)[0] : undefined;
      for (const p of r.peers) {
        if (!p) continue;
        const soloIdle = active.length === 1 && p === active[0] && t - p.lastIn > SOLO_MS;
        if (soloIdle || p === stalled || (p.slot >= 4 && p.playing && t - p.lastIn > IDLE_MS)) {
          tell(p, { t: 'err', m: 'Connection was idle too long.' });
          drop(p);
          p.ws.close(1001, 'Idle');
        } else if (!p.playing && t - p.joinAt > JOIN_MS) {
          tell(p, { t: 'err', m: 'Joining took too long.' });
          drop(p);
          p.ws.close(1000, 'Join expired');
        }
      }
    }
  }, IDLE_SWEEP_MS);
  return new Promise((ok, no) => {
    // A busy desktop port falls back to an ephemeral port. Release the failed listener's sweep.
    const failed = (err: Error) => { clearInterval(timer); wss.close(); no(err); };
    wss.once('error', failed);
    http.listen(o.port ?? PORT, o.host ?? '0.0.0.0', () => {
      wss.off('error', failed);
      const a = http.address(), port = typeof a === 'object' && a ? a.port : 0; log(`Rubble Republic server on port ${port}`);
      ok({ port, http, rooms, close: () => new Promise<void>((d) => { clearInterval(timer); for (const p of peers) p.ws.terminate(); wss.close(() => http.close(() => d())); }) });
    });
  });
}
function decodeURIComponentSafe(s: string): string { try { return decodeURIComponent(s).replace(/\0/g, ''); } catch { return '/'; } }
/** LAN discovery is optional, including in containers with restricted interfaces. */
export function lanAddresses(scan = networkInterfaces): string[] {
  try {
    return Object.values(scan()).flat().filter(n => n?.family === 'IPv4' && !n.internal).map(n => n!.address);
  } catch { return []; }
}
