import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { startServer } from '../src/server/server.ts';
import { NetSession, type Link } from '../src/net/session.ts';
import { packInput, readInput, PROTOCOL } from '../src/net/protocol.ts';
import { applyCmd, newGame } from '../src/sim/step.ts';
import { hashState } from '../src/sim/state.ts';
import { botInput, newBot } from '../src/bot/bot.ts';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A WebSocket with artificial latency and jitter in both directions. Order is kept, as TCP does. */
function lagged(port: number, lag: number, jitter: number): { link: Link; bind(s: NetSession): void; open: Promise<void> } {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`); let s: NetSession | null = null;
  // One queue per direction, because timers alone may fire out of order and TCP never does.
  const pipe = <X>(f: (x: X) => void) => { const q: [number, X][] = []; let last = 0; const run = () => { while (q.length && q[0][0] <= performance.now()) f(q.shift()![1]); if (q.length) setTimeout(run, 1); }; return (x: X) => { last = Math.max(last, performance.now() + lag / 2 + Math.random() * jitter); q.push([last, x]); if (q.length === 1) setTimeout(run, 1); }; };
  const input = pipe((v: string | Uint8Array) => s?.receive(v)), output = pipe((d: string | Uint8Array) => { if (ws.readyState === 1) ws.send(d); });
  ws.on('message', (d, bin) => input(bin ? new Uint8Array(d as Buffer) : d.toString()));
  return { bind: (x) => { s = x; }, open: new Promise((r) => ws.on('open', () => r())), link: { send: output, close: () => ws.close() } };
}
const play = (list: NetSession[]) => { const m = list.map((_, i) => newBot(i + 5)); const go = setInterval(() => list.forEach((s, i) => { if (s.live) s.update([s.slots.length ? botInput(s.rb.s, s.slot, m[i]) : 0]); }), 1000 / 60); return () => clearInterval(go); };
/** Newest tick that every peer has confirmed and still holds. */
const agree = (a: NetSession, b: NetSession) => { const x = a.rb as unknown as { snaps: Map<number, never> }, y = b.rb as unknown as { snaps: Map<number, never> }; let t = Math.min(a.rb.confirmed, b.rb.confirmed, a.rb.s.tick, b.rb.s.tick); while (t > 0 && !(x.snaps.has(t) && y.snaps.has(t))) t--; assert.ok(t > 0, 'no shared tick'); return [hashState(x.snaps.get(t)!), hashState(y.snaps.get(t)!), t]; };

test('input frames survive a round trip and junk is rejected', () => {
  assert.deepEqual(readInput(packInput(2, 70000, -3, [1, 1023, 0])), { slot: 2, first: 70000, adv: -3, bits: [1, 1023, 0] });
  for (const j of [[], [1, 2, 3], [1, 9, 0, 0, 0, 0, 0, 1, 0, 0], [1, 0, 0, 0, 0, 0, 0, 5, 1, 0]]) assert.equal(readInput(Uint8Array.from(j)), null);
});

for (const [lag, jit] of [[0, 0], [90, 40], [180, 60]]) test(`two peers stay in sync, late join, ${lag} ms lag, ${jit} ms jitter`, { timeout: 60000 }, async (ctx) => {
  const srv = await startServer({ port: 0, quiet: true, host: '127.0.0.1' });
  ctx.after(() => srv.close());
  const host = newGame(77, { diff: 1, lock: false, lives: 50 }, [1, 2]); applyCmd(host, { c: 'join', slot: 0, hero: 'mags' });
  const A = lagged(srv.port, lag, jit), a = new NetSession(A.link, host); A.bind(a); await A.open; a.create('Ann', 'Test', true, 'pw');
  // Wait for the relay response even on busy runners. Keep the gameplay and drift budgets fixed.
  await ctx.waitFor(() => assert.equal(a.live, true), { timeout: 3000 });
  const stop = play([a]); a.command({ c: 'go', m: 3 }); await wait(1500); stop();
  const B = lagged(srv.port, lag, jit), b = new NetSession(B.link, newGame(1)); B.bind(b); await B.open;
  b.join('Bob', a.code, 'nope', 'ton', 0);
  await ctx.waitFor(() => assert.match(b.lastErr, /password/i), { timeout: 3000 });
  assert.equal(b.live, false);
  b.join('Bob', a.code, 'pw', 'ton', 0);
  const stop2 = play([a, b]); ctx.after(stop2); await wait(6000);
  assert.equal(b.rb.s.mission, 3); assert.ok(b.rb.s.players[0].on && b.rb.s.players[1].on, 'both players are present'); assert.ok(b.rb.s.tick > 200);
  const [x, y, t] = agree(a, b); assert.equal(x, y, `hash at tick ${t}`);
  assert.ok(Math.abs(a.rb.s.tick - b.rb.s.tick) < 40, `drift ${a.rb.s.tick} ${b.rb.s.tick}`);
  if (lag) assert.ok(a.rb.rollbacks > 0, 'lag must cause rollbacks');
  // The host leaves. The other peer takes over and keeps running.
  a.close(); await wait(400 + lag); const was = b.rb.s.tick; await wait(700); stop2();
  assert.ok(b.rb.s.tick > was + 20, 'game continues'); assert.equal(b.host, 1); assert.equal(b.rb.s.players[0].on, false);
  b.close();
});

test('a corrupted peer is resynced from the host', { timeout: 30000 }, async () => {
  const srv = await startServer({ port: 0, quiet: true, host: '127.0.0.1' });
  const host = newGame(5, { diff: 1, lock: false, lives: 50 }, []); applyCmd(host, { c: 'join', slot: 0, hero: 'mags' });
  const A = lagged(srv.port, 30, 5), a = new NetSession(A.link, host); A.bind(a); await A.open; a.create('Ann', 'T', false, ''); await wait(120);
  let resynced = 0; const B = lagged(srv.port, 30, 5), b = new NetSession(B.link, newGame(1), { onState: () => { resynced++; } }); B.bind(b); await B.open; b.join('Bob', a.code, '', 'ton', 0);
  const stop = play([a, b]); await wait(1500); b.rb.s.players[0].score = 12345; await wait(5000); stop();
  assert.ok(resynced > 0, 'resync happened'); const [x, y] = agree(a, b); assert.equal(x, y);
  a.close(); b.close(); await srv.close();
});

test('the server survives hostile traffic', { timeout: 20000 }, async () => {
  const srv = await startServer({ port: 0, quiet: true, host: '127.0.0.1' });
  const junk: (string | Buffer)[] = ['', '{', 'null', '[]', '{"t":5}', '{"t":"join"}', '{"t":"snap","to":9,"tick":-1,"state":5}', '{"t":"cmd","cmd":null}', '{"t":"create","v":1,"name":{"a":1},"tick":"x"}', '{"t":"hash","tick":1e99,"h":"z"}', Buffer.from([1, 0]), Buffer.alloc(300, 1), '{"t":"list"}', '{"t":"chat","m":{}}'];
  for (const j of junk) { const ws = new WebSocket(`ws://127.0.0.1:${srv.port}`); await new Promise((r) => ws.on('open', r)); ws.send(j); ws.send('{"t":"ready"}'); await wait(15); ws.terminate(); }
  const flood = new WebSocket(`ws://127.0.0.1:${srv.port}`); await new Promise((r) => flood.on('open', r)); const closed = new Promise((r) => flood.on('close', r)); for (let i = 0; i < 2000; i++) flood.send('{"t":"list"}'); await closed;
  const h = await (await fetch(`http://127.0.0.1:${srv.port}/healthz`)).json() as { ok: boolean; rooms: number }; assert.equal(h.ok, true); assert.equal(h.rooms, 0);
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json']) assert.equal((await fetch(`http://127.0.0.1:${srv.port}${p}`)).status, 404);
  await srv.close();
});

test('the previous client receives a clear version mismatch before opening a room',async()=>{
 const srv=await startServer({port:0,quiet:true,host:'127.0.0.1'});
 const ws=new WebSocket('ws://127.0.0.1:'+srv.port);
 try{
  await new Promise<void>((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)});
  const reply=new Promise<string>(resolve=>ws.once('message',raw=>resolve(raw.toString())));
  ws.send(JSON.stringify({t:'create',v:8,name:'Guest',room:'Testing',tick:0}));
  assert.deepEqual(JSON.parse(await reply),{t:'err',m:'Version mismatch. Update the game.'});
 }finally{ws.terminate();await srv.close();}
});

test('a spectator watches without occupying a crew slot, only the host dispatches or removes',async t=>{
  const srv=await startServer({port:0,quiet:true});
  const clients:NetSession[]=[];
  t.after(async()=>{for(const c of clients)c.close();await srv.close();});
  const connect=async()=>{
    const pipe=lagged(srv.port,1,0), s=newGame(1);
    applyCmd(s,{c:'join',slot:0});
    const n=new NetSession(pipe.link,s);pipe.bind(n);await pipe.open;clients.push(n);return n;
  };
  // Let network events (including the 24 tick seat delay) drive assertions under CI load.
  const advance=async(predicate:()=>boolean)=>{
    for(let i=0;i<350&&!predicate();i++){
      for(const n of clients)n.update([0]);
      await wait(10);
    }
    assert.ok(predicate());
  };
  const host=await connect();host.create('A','dock',false,'key');await advance(()=>!!host.code);
  const guest=await connect();guest.join('B',host.code,'key','mags',0);
  const viewer=await connect();viewer.join('V',host.code,'key','ton',0,true);
  await advance(()=>clients.every(n=>n.live&&n.rb.s.players[1].on));
  assert.ok(viewer.live&&viewer.watching);assert.deepEqual(viewer.slots,[]);
  assert.equal(host.rb.s.players.filter(p=>p.on).length,2);
  guest.remove(0);guest.dispatch();viewer.ballot({ready:true,m:33,diff:2,hero:'doc'});
  guest.ballot({ready:true,m:1,diff:0,hero:'sparks'});
  host.ballot({ready:true,m:1,diff:0,hero:'ton'});
  await advance(()=>host.lobby.filter(p=>p?.ready).length===2);assert.equal(host.lobby[1]?.hero,'sparks');assert.equal(host.lobby.filter(Boolean).length,2);
  assert.equal(host.rb.s.mission,0);
  host.dispatch();
  await advance(()=>clients.every(n=>n.rb.s.cutThen===1));
  for(const n of clients){
    assert.equal(n.rb.s.rules.diff,0);assert.equal(n.rb.s.players[1].start,'sparks');
    assert.equal(n.rb.s.cutThen,1);
  }
  host.remove(guest.slot);await advance(()=>!host.names[1]);assert.equal(host.names[1],'');assert.equal(host.host,0);
});

test('immediate dispatch waits for the joining seat, and the last player closes spectators',async t=>{
  const srv=await startServer({port:0,quiet:true});
  t.after(()=>srv.close());
  const connect=async()=>{
    const pipe=lagged(srv.port,0,0),s=newGame(12);
    applyCmd(s,{c:'join',slot:0});
    const n=new NetSession(pipe.link,s);pipe.bind(n);await pipe.open;return n;
  };
  async function until(predicate:()=>boolean){
    for(let i=0;i<100&&!predicate();i++)await wait(10);
    assert.ok(predicate());
  }
  const host=await connect();host.create('Host','test',false,'');
  await until(()=>!!host.code);
  const room=srv.rooms.get(host.code)!;
  const guest=await connect(),viewer=await connect();
  guest.join('Guest',host.code,'','mags',0);
  viewer.join('Viewer',host.code,'','ton',0,true);
  await until(()=>guest.slots.length>0&&viewer.live);
  const socket=room.peers[viewer.slot]!.ws;
  for(const n of [guest,host])n.ballot({hero:'ton',m:1,diff:1,ready:true});
  await until(()=>host.lobby.filter(q=>q?.ready).length===2);
  host.dispatch();await until(()=>room.cmds.some(([,c])=>c.c==='dispatch'));
  const tick=(kind:string)=>room.cmds.find(([,c])=>c.c===kind)![0];
  assert.ok(tick('dispatch')>=tick('join'),'dispatch before scheduled seat');
  guest.close();host.close();
  await until(()=>socket.readyState===WebSocket.CLOSED);
  assert.equal(srv.rooms.size,0);
});

import {B,packState} from '../src/sim/state.ts';
test('a replacement replays the old occupant’s last input in the initial snapshot and resync',()=>{
  const s=newGame(931);
  applyCmd(s,{c:'join',slot:0});applyCmd(s,{c:'join',slot:1});
  const n=new NetSession({send:()=>{},close:()=>{}},newGame(1));
  n.receive(JSON.stringify({t:'joined',slot:1,host:0,code:'TEST1',fresh:false,names:['Host','Guest']}));
  const snap={t:'snap',tick:0,state:packState(s),log:[[1,1,B.FIRE]],cmds:[[2,{c:'leave',slot:1}]]};
  n.receive(JSON.stringify({...snap,resync:false}));
  assert.equal(n.rb.input(1,1),B.FIRE);
  const join={c:'join',slot:1,hero:'ton'};
  n.receive(JSON.stringify({t:'cmd',tick:28,cmd:join}));
  n.receive(JSON.stringify({...snap,resync:true,cmds:[...snap.cmds,[28,join]]}));
  assert.equal(n.rb.input(1,1),B.FIRE);assert.equal(n.rb.input(1,3),0);
});

test('a spectator cannot expire a solo host, while stale viewers and inactive co-op seats still expire', async t => {
  t.mock.timers.enable({apis:['setInterval']});
  const srv=await startServer({port:0,quiet:true,host:'127.0.0.1'});
  t.after(()=>srv.close());
  async function connect() {
    const pipe=lagged(srv.port,0,0), state=newGame(15);
    applyCmd(state,{c:'join',slot:0});
    const n=new NetSession(pipe.link,state);
    pipe.bind(n);
    await pipe.open;
    return n;
  }
  const host=await connect();
  host.create('Host','Test',false,'');
  await t.waitFor(()=>assert.ok(host.code));
  const room=srv.rooms.get(host.code)!;
  const viewer=await connect();
  viewer.join('Observer',host.code,'','mags',0,true);
  await t.waitFor(()=>assert.ok(room.peers[4]?.playing));
  const solo=room.peers[0]!;
  solo.lastIn=Date.now()-12000;
  t.mock.timers.tick(2000);
  assert.ok(room.peers[0]===solo);
  assert.ok(room.peers[4]?.playing);
  room.peers[4]!.lastIn=Date.now()-12000;
  t.mock.timers.tick(2000);
  assert.equal(room.peers[4],null);
  assert.ok(room.peers[0]===solo);
  const guest=await connect();
  guest.join('Guest',host.code,'','ton',0);
  await t.waitFor(()=>assert.ok(room.peers[1]?.playing));
  t.mock.timers.tick(2000);
  assert.equal(room.peers[0],null);
  assert.equal(room.host,1);
});

import {starter} from '../src/content/break.ts';
test('shared practice validates the map, cancels readiness and promotes a watcher with fresh credit',async t=>{
  const srv=await startServer({port:0,quiet:true});
  const clients:NetSession[]=[];
  t.after(async()=>{for(const c of clients)c.close();await srv.close();});
  const connect=async()=>{
    const pipe=lagged(srv.port,1,0), s=newGame(1);
    applyCmd(s,{c:'join',slot:0});
    const n=new NetSession(pipe.link,s);pipe.bind(n);await pipe.open;clients.push(n);return n;
  };
  // Let network events (including the 24 tick seat delay) drive assertions under CI load.
  const advance=async(predicate:()=>boolean)=>{
    for(let i=0;i<350&&!predicate();i++){
      for(const n of clients)n.update([0]);
      await wait(10);
    }
    assert.ok(predicate());
  };
  const host=await connect();host.create('A','dock',false,'key');await advance(()=>!!host.code);
  const guest=await connect();guest.join('B',host.code,'key','mags',0);
  const viewer=await connect();viewer.join('V',host.code,'key','ton',0,true);
  await advance(()=>clients.every(n=>n.live&&n.rb.s.players[1].on));
  assert.ok(viewer.live&&viewer.watching);assert.deepEqual(viewer.slots,[]);
  assert.equal(host.rb.s.players.filter(p=>p.on).length,2);
  const pick={ready:true,m:1,diff:1,hero:'mags'};
  host.ballot(pick);guest.ballot(pick);
  await advance(()=>host.lobby.filter(b=>b?.ready).length===2);
  guest.share(starter());host.share('x'.repeat(336));
  await advance(()=>!!host.lastErr);assert.equal(guest.blueprint,'');
  host.share(starter());
  await advance(()=>clients.every(n=>n.blueprint===starter()&&!n.lobby.some(b=>b?.ready)));
  viewer.promote();
  await advance(()=>clients.every(n=>n.rb.s.players[2].on));
  assert.equal(viewer.slot,2);assert.deepEqual(viewer.slots,[2]);
  const kits='a'+'1'.repeat(17);viewer.uniforms(['mags','invalid'],kits);
  await advance(()=>clients.every(n=>n.rb.s.players[2].uniforms==='mags'&&n.rb.s.players[2].kits===kits));
  // A new host proposal invalidates any readiness that reached the relay
  // first. Check that case before acknowledging the proposal on each peer.
  guest.ballot(pick);
  await advance(()=>host.lobby[1]?.ready===true);
  host.ballot({...pick,op:'studio'});
  await advance(()=>clients.every(n=>n.lobby[0]?.op==='studio'&&n.lobby[0]?.ready&&!n.lobby[1]?.ready));
  for(const n of [guest,viewer])n.ballot({...pick,op:'studio'});
  await advance(()=>host.lobby.filter(b=>b?.ready).length===3);
  host.dispatch();
  await advance(()=>clients.every(n=>n.rb.s.job?.grid===starter()));
  assert.equal(viewer.rb.s.players[2].kills,0);assert.equal(viewer.rb.s.players[2].kits,kits);
});

test('incompatible railway builds cannot occupy a player or spectator seat', async () => {
  const srv = await startServer({ port: 0, quiet: true, host: '127.0.0.1' });
  const url = 'ws://127.0.0.1:' + srv.port;
  const host = new WebSocket(url), guest = new WebSocket(url);
  function request(ws: WebSocket, payload: object) {
    const reply = new Promise<{ t: string; code: string; m: string }>(resolve =>
      ws.once('message', data => resolve(JSON.parse(data.toString()))));
    ws.send(JSON.stringify(payload));
    return reply;
  }
  try {
    await Promise.all([host, guest].map(ws => new Promise<void>((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    })));
    const { code } = await request(host, { t: 'create', v: PROTOCOL, name: 'Host', room: 'Rail', tick: 0 });
    assert.ok(code);
    for (const v of [10, 11]) {
      for (const watch of [false, true]) {
        const response = await request(guest, { t: 'join', code, v, watch, name: 'Preview' });
        assert.equal(response.t, 'err');
        assert.match(response.m, /version mismatch/i);
        assert.equal(srv.rooms.get(code)!.peers.filter(Boolean).length, 1);
      }
    }
    assert.equal((await request(guest, { t: 'join', code, v: PROTOCOL, name: 'Current' })).t, 'joined');
  } finally {
    guest.terminate();
    host.terminate();
    await srv.close();
  }
});
