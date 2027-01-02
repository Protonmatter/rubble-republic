import {isPort} from '../content/sites.ts';
import {narrate} from './narration.ts';
import type { Job } from '../content/operations.ts';
import { relayAddress, validRoomList } from './relay.ts';
import {recentServers} from './recent.ts';
// Entry point: boot, main loop, session changes, saving.
import { budget, intensity } from './presentation.ts';
import { encounters } from './field-guide.ts';
import { loadAssets } from './assets.ts';
import { Renderer } from './render.ts';
import { Hud } from './hud.ts';
import { tier } from '../sim/tools.ts';
import { Input, type Device } from './input.ts';
import { music, play, playEvents, soundScene, setVolumes, unlockAudio, vol } from './audio.ts';
import { nearestView, viewOrigins } from './camera.ts';
import { listeners } from './soundscape.ts';
import { Ui } from './ui.ts';
import { LocalSession, NetSession, localParticipants, isHost, type Link, type Session } from '../net/session.ts';
import { IDLE_SWEEP_MS, PORT, RECOVERY_MS, clean } from '../net/protocol.ts';
import { startJob, applyCmd, launch, newGame } from '../sim/step.ts';
import { cloneState, type Ev, type State } from '../sim/state.ts';
import { contractStatus } from '../content/contracts.ts';
import { META } from '../content/campaign.ts';
import { SCENES } from '../content/story.ts';
const STEP = 1000 / 60, $ = (s: string) => document.querySelector(s) as HTMLElement;
import { ProfileStore } from './storage.ts';
import { bonus, operation, type Mode } from '../content/operations.ts';
import { HERO,HEROES } from '../content/heroes.ts';
import { award, workers, presentedState } from './progress.ts';
let settledTick = -1, builtIn = false, builtInPort = 0;
const store=new ProfileStore(()=>window.localStorage);
const save=store.load(), persist=()=>store.save(save);
const saveWarning=$('#save-warning');
const boot = $('#boot'), stage = $('#stage'), touchEl = $('#touch');
const world = $('#world') as HTMLCanvasElement, hudCv = $('#hud') as HTMLCanvasElement;
const R = new Renderer(world), H = new Hud(hudCv), I = new Input(save.binds);
let sess: Session | null = null, demo: LocalSession | null = null, devices: Device[] = [{ kind: 'solo' }], paused = false, frame = 0, fps = 60, lan: string[] = [], chat: { s: string; t: number }[] = [], stall = 0; const seenJoin: string[] = ['', '', '', ''];
const cur = (): Session | null => sess ?? demo;

function fit(): void { const r = innerWidth / innerHeight, tall = r < 1.2 && I.touchSeen; const w = Math.min(innerWidth, (tall ? innerHeight * 0.62 : innerHeight) * (16 / 9)), h = (w * 9) / 16; stage.style.width = `${w}px`; stage.style.height = `${h}px`; document.body.classList.toggle('tall', tall); const k = Math.max(1, Math.min(innerWidth / 640, innerHeight / 360)); document.documentElement.style.setProperty('--u', `${Math.max(1, Math.min(2.4, k)).toFixed(2)}px`); }
addEventListener('resize', fit);
const applyOpts = () => { vol.sfx = save.opt.sfx; vol.ambience = save.opt.ambience; vol.music = save.opt.music; setVolumes(); R.fx.shakeScale = save.opt.reduced ? 0 : save.opt.shake; R.low=save.opt.detail===0;
  R.reduced=save.opt.reduced; document.body.classList.toggle('reduced',save.opt.reduced); };

function startDemo(): void { const m = [1, 2, 7, 13, 17, 24][Math.floor(Math.random() * 6)], s = newGame(Date.now() | 0, { diff: 0, lock: false, lives: 9 }, Array.from({ length: 31 }, (_, i) => i + 1)); demo = new LocalSession(s); demo.join('jill', 0, true); demo.join('fuse', 0, true); launch(s, m); while (s.phase === 'cut') demo.command({ c: 'go', m: 0 }); if (s.mission !== m) { const k = SCENES[`pre${m}`]; delete SCENES[`pre${m}`]; launch(s, m); if (k) SCENES[`pre${m}`] = k; } }
function title(msg = ''): void { $('#briefing').hidden=true; sess?.close(); sess = null; paused = false; void window.rr?.stop(); builtIn=false; lan = []; if (!demo) startDemo(); ui.open('title', true); if (msg) ui.say(msg); touchEl.classList.remove('on'); }
function enter(s: Session): void { settledTick = -1; sess = s; demo = null; paused = false; ui.close(); H.reset(); R.uniforms=H.uniforms=save.book.uniforms??[]; R.fx.clear(); R.fx.bannerT=0;
  for(const slot of s.slots) H.showKit(slot,s.rb.s.players[slot].hero,R.labels(slot),s.rb.s.tick); chat = []; if (I.touchSeen) touchEl.classList.add('on'); }
R.labels = (slot) => I.labels(devices[sess?.slots.indexOf(slot)??0]??{kind:'solo'});
let keyboardOnly = false;
/** Returns false when a new campaign could not be saved and the player has not agreed to play it anyway. */
function startLocal(fresh: boolean, pair = false, unsaved = false, separate = false): boolean {
  if (fresh) {
    const starter=save.hero;
    if (unsaved) store.startTemporary(save);
    else if (!store.erase(save)) return false;
    if(['mags','ton','sparks'].includes(starter))save.hero=starter;
  }
  const s = newGame((Date.now() ^ (Math.random() * 1e9)) | 0, { ...save.rules }, save.cleared), l = new LocalSession(s); l.join(save.hero, save.hat); keyboardOnly = separate; devices = [{ kind: separate ? 'keyboard' : 'solo' }]; if (pair) { l.join('ton',0); devices=[{kind:'left'},{kind:'right'}]; }
  if (!save.cleared.length) launch(s, 1); enter(l);
  return true;
}

function playFromBoard(id:number|Mode|Job):void {
  if(sess?.online) return;
  let local:LocalSession;
  if(sess instanceof LocalSession) local=sess;
  else {
    local=new LocalSession(newGame(Date.now()|0,{...save.rules},save.cleared));
    local.join(save.hero, save.hat);keyboardOnly=false;devices=[{kind:'solo'}];
  }
  const s=local.rb.s;
  if(typeof id==='number') applyCmd(s,{c:'go',m:id});
  else startJob(s,typeof id==='object'?id:operation(id,Date.now(),save.grid));
  enter(local);
}
/* ---------- Online ---------- */
function address(): string {
  if (save.server.trim()) return relayAddress(save.server, location.protocol === 'https:');
  if (location.protocol.startsWith('http') && !window.RR_ASSETS && !window.rr)
    return relayAddress(location.origin);
  return '';
}
const addressHelp = 'Enter a server like https://play.example.org or 192.168.1.20:7777. Secure pages need HTTPS or WSS.';
function dial(url: string, ok: (ws: WebSocket) => void, bad: (m: string) => void): void { let ws: WebSocket, done = false; try { ws = new WebSocket(url); } catch { return bad('That address does not look right. Try 192.168.1.20:7777.'); } ws.binaryType = 'arraybuffer'; const t = setTimeout(() => { if (!done) { done = true; ws.close(); bad(`No answer from ${url}. Check the address and that the host is running.`); } }, 6000); ws.onopen = () => { if (done) return; done = true; clearTimeout(t); ok(ws); }; ws.onerror = () => { if (!done) { done = true; clearTimeout(t); bad(`Could not reach ${url}.`); } }; }
const linkOf = (ws: WebSocket): Link => ({
  send: (d) => { if (ws.readyState === WebSocket.OPEN) ws.send(d); },
  close: () => { ws.onmessage = null; ws.onclose = null; ws.close(); },
});
let rejoining: AbortController | undefined;
/** One dropped connection. Every attempt to return shares the same deadline. */
interface Recovery { signal: AbortSignal; until: number }
interface WireHooks { ready(): void; refused?(m: string): void; recover?(r: Recovery): void }
function wire(ws: WebSocket, n: NetSession, { ready, refused = (m) => ui.say(m), recover }: WireHooks): void {
  let entered = false;
  ws.onmessage = (e) => {
    const hadCode = !!n.code;
    try {
      n.receive(typeof e.data === 'string' ? e.data : new Uint8Array(e.data));
    } catch {
      n.lastErr = 'Unable to read this room. Check that everyone uses the same build.';
      ws.close();
      return;
    }
    if (!hadCode && n.code && !n.live) ui.say('Receiving the world...');
    // A fresh seat gets its join tick after the snapshot. Spectators never get a seat.
    if (!entered && n.live && (n.watching || n.slots.length)) {
      entered = true;
      ready();
    }
  };
  ws.onclose = () => {
    if (!entered) return refused(n.lastErr || 'The room closed.');
    if (sess !== n) return;
    if (isHost(n) && n.live) {
      const s = cloneState(n.rb.confirmedState()), l = new LocalSession(s);
      for (const p of s.players) if (p.on && p.slot !== n.slot) applyCmd(s, { c: 'leave', slot: p.slot });
      l.slots = [n.slot];
      l.rb.on = s.players.map((p) => p.on);
      sess = l;
      note('Server closed. Playing on alone.');
    } else if (recover && !n.lastErr && n.live) {
      title('Connection lost. Rejoining the room...');
      rejoining = new AbortController();
      const { signal } = rejoining, until = performance.now() + RECOVERY_MS;
      setTimeout(() => { if (!signal.aborted) recover({ signal, until }); }, 700);
    } else title(n.lastErr || 'Lost the connection to the room.');
  };
}
const note = (s: string) => { chat.push({ s, t: 420 }); };
const hooksFor = () => ({ onChat: (slot: number, m: string) => note(`${(sess as NetSession)?.names[slot] || 'Digger'}: ${m}`), onErr: (m: string) => { ui.say(m); }, onState: (m: string) => note(m), onNames: (n: string[]) => { n.forEach((x, i) => { if (x && !seenJoin[i] && sess instanceof NetSession && i !== sess.slot) note(`${x} joined`); if (!x && seenJoin[i]) note(`${seenJoin[i]} left`); seenJoin[i] = x; }); } });
async function host(room: string, pass: string, pub: boolean, remote: boolean): Promise<void> {
  if (sess && (sess.slots.length > 1 || sess.rb.s.phase==='won')) return ui.say('Each online player needs a separate device.');
  save.name = clean(save.name, 14) || 'Digger'; persist(); let url = address(); ui.say('Opening the room...');
  if (window.rr && !remote) { try { const r = await window.rr.host(PORT); builtIn=true; builtInPort=r.port; lan = r.lan.map((a) => `${a}:${r.port}`); url = `ws://127.0.0.1:${r.port}`; } catch (e) { return ui.say(`Could not host: ${(e as Error).message}`); } }
  if (!url) return ui.say(addressHelp);
  dial(url, (ws) => {
    let s: State; if (sess && !sess.online) { s = cloneState(sess.rb.s); for (const p of s.players) if (p.on && p.slot !== 0) applyCmd(s, { c: 'leave', slot: p.slot }); if (!s.players[0].on) applyCmd(s, { c: 'join', slot: 0, hero: save.hero, hat: save.hat }); } else { s = newGame((Date.now() ^ (Math.random() * 1e9)) | 0, { ...save.rules }, save.cleared); applyCmd(s, { c: 'join', slot: 0, hero: save.hero, hat: save.hat }); }
    const n = new NetSession(linkOf(ws), s, {
      ...hooksFor(),
      onErr(message) {
        ui.say(message);
        if (!n.live) n.close();
      },
    });
    wire(ws, n, {
      ready() {
        keyboardOnly = false;
        devices = [{ kind: 'solo' }];
        enter(n);
        note(`Room ${n.code} is open.`);
        if (lan.length) note(`Friends join: ${lan[0]}  code ${n.code}`);
      },
    });
    n.create(save.name, room, pub, pass);
  }, (m) => ui.say(m));
}
function join(code: string, pass: string, watch = false, recovery?: Recovery): void {
  save.name = clean(save.name, 14) || 'Digger';
  persist();
  const url = address();
  if (!url) return ui.say(addressHelp);
  if (!/^[A-Z0-9]{5}$/i.test(code)) return ui.say('Room codes have 5 letters or numbers.');
  if (!recovery) ui.say('Knocking...');
  // Only a recovering guest tries again. Manual joins get the answer at once.
  const later = (attempt: () => void, status: string): number | undefined => {
    if (!recovery || recovery.signal.aborted || performance.now() + IDLE_SWEEP_MS > recovery.until) return;
    ui.say(status+' '+Math.ceil((recovery.until-performance.now())/1000)+'s remaining. Select any menu to cancel.');
    return window.setTimeout(() => { if (!recovery.signal.aborted) attempt(); }, IDLE_SWEEP_MS);
  };
  const unreachable = (message: string) => {
    if (recovery?.signal.aborted) return;
    if (!later(() => join(code, pass, watch, recovery), 'Still trying to rejoin the room...')) ui.say(message);
  };
  dial(url, (ws) => {
    if (recovery?.signal.aborted) return ws.close();
    let timer: number | undefined, rejected = false;
    const request = () => n.join(save.name, code.toUpperCase(), pass, save.hero, save.hat, watch);
    const cancel = () => {
      window.clearTimeout(timer);
      n.close();
    };
    const n = new NetSession(linkOf(ws), newGame(1), {
      ...hooksFor(),
      onErr(message, reason) {
        // The relay may still hold a stale seat. Ask again on this unjoined socket.
        if (!n.code && reason === 'full' && (timer = later(request, 'Waiting for a seat to reopen...'))) return;
        rejected = true;
        if (!n.code) cancel();
        if(reason==='full' && recovery){
          ui.offerWatch(code,()=>join(code,pass,true));
        }else ui.say(message);
      },
    });
    recovery?.signal.addEventListener('abort', cancel, { once: true });
    ws.addEventListener('close', () => {
      window.clearTimeout(timer);
      recovery?.signal.removeEventListener('abort', cancel);
    }, { once: true });
    wire(ws, n, {
      ready() {
        recovery?.signal.removeEventListener('abort', cancel);
        sess?.close();
        keyboardOnly = false; devices = [{ kind: 'solo' }];
        enter(n);
        recentServers(save.server ? url : '');
        note(n.watching ? 'Spectating / Room menu to follow a player' :
          recovery ? 'Rejoined on a fresh seat.' : 'Room menu / Vote for the next site');
      },
      refused: (m) => rejected ? ui.say(m) : unreachable(m),
      recover: (r) => join(code, pass, n.watching, r),
    });
    request();
  }, unreachable);
}
let listRequest = 0;
function rooms(): void {
  const id = ++listRequest, url = address();
  ui.setRooms([]);
  if (!url) return;
  const current = () => id === listRequest && address() === url && ui.screen === 'friends';
  const failed = () => { if (current()) ui.setRooms([], 'Server unavailable. Check the address and refresh.'); };
  dial(url, ws => {
    if (!current()) return ws.close();
    const timer = setTimeout(() => { failed(); ws.close(); }, 6000);
    ws.onmessage = event => {
      clearTimeout(timer);
      try {
        const reply = JSON.parse(event.data);
        if (current() && reply.t === 'rooms' && validRoomList(reply.rooms)) ui.setRooms(reply.rooms);
        else failed();
      } catch { failed(); }
      ws.close();
    };
    ws.send('{"t":"list"}');
  }, failed);
}
const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => undefined); };
const ui = new Ui($('#ui'), {
  save, store, persist, play:playFromBoard, start: startLocal, resume: () => { paused = false; ui.close(); }, retry: () => { sess?.command({ c: 'retry' }); paused = false; ui.close(); }, hub: () => { sess?.command({ c: 'go', m: 0 }); paused = false; ui.close(); }, quitGame: () => title(), quitApp: () => window.rr?.quit(),
  room:()=>sess instanceof NetSession?sess:null,
  host: (a, b, c, remote) => void host(a, b, c, remote), join, rooms, addBot: () => { if (sess instanceof LocalSession) sess.join(['jill', 'fuse', 'ton', 'sparks'][sess.botSlots.length] ?? 'mags', 0, true); }, dropBot: () => { if (sess instanceof LocalSession) { const b = sess.botSlots; if (b.length) sess.leave(b[b.length - 1]); } },
  apply: applyOpts, fullscreen, erase: () => store.erase(save), canHost: !!window.rr, app: !!window.rr,
  info: () => ({ builtIn, builtInPort, playing:sess?.rb.s.phase==='play', won:sess?.rb.s.phase==='won', pads:I.pads(), flag:(sess?.rb.s.cp??-1)>=0,
    challenge:sess?bonus(sess.rb.s.job,sess.rb.s.mission):'', kits:sess?.slots.map(slot=>({slot,id:sess!.rb.s.players[slot].hero,keys:R.labels(slot)}))??[],
    server:builtIn ? lan[0] || '' : address(), online: !!sess?.online, host: !!sess && isHost(sess), mission: sess?.rb.s.mission ?? 0, bots: sess instanceof LocalSession ? sess.botSlots.length : 0, crew: sess?.rb.s.players.filter((p) => p.on).length ?? 0, code: sess instanceof NetSession ? sess.code : '', lan, touch: I.touchSeen }),
});
ui.onOpen = (o) => {
  rejoining?.abort();
  rejoining = undefined;
  I.enabled = !o; I.release(); touchEl.classList.toggle('on', !o && I.touchSeen && !!sess); }; ui.capture = (f) => { I.onKey = f; };
const pause = () => { if (!sess) return; if (ui.screen) { paused = false; ui.close(); } else { paused = true; ui.open('pause', true); } }; I.onPause = pause; $('#pause').addEventListener('click', pause);
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlockAudio, { passive: true });
addEventListener('touchstart', () => { fit(); if (sess && !ui.screen) touchEl.classList.add('on'); }, { passive: true });
addEventListener('keydown', (e) => { if (e.code === 'F2' && sess instanceof LocalSession && !ui.screen) { e.preventDefault(); if (devices.some((d) => d.kind === 'right')) { const i = devices.findIndex((d) => d.kind === 'right'); sess.leave(sess.slots[i]); devices.splice(i, 1); devices[0] = { kind: keyboardOnly ? 'keyboard' : 'solo' }; } else if (sess.join('ton', 0) >= 0) { devices[0] = { kind: 'left' }; devices.push({ kind: 'right' }); note('Player 2: arrows, Enter, quote, semicolon, L'); } } if (e.code === 'F11') { e.preventDefault(); fullscreen(); } if (e.code === 'Enter' && sess instanceof NetSession && !ui.screen && (e.target as HTMLElement).tagName !== 'INPUT') { const c = $('#chat') as HTMLInputElement; c.classList.add('on'); c.focus(); e.preventDefault(); } });
$('#chat').addEventListener('keydown', (e) => { const c = e.target as HTMLInputElement; if (e.code === 'Enter' || e.code === 'Escape') { e.stopPropagation(); if (e.code === 'Enter' && c.value.trim() && sess instanceof NetSession) sess.chat(c.value); c.value = ''; c.classList.remove('on'); c.blur(); } });

let menuPad = 0;
function pads(): void {
  I.poll(devices);
  const count = document.getElementById('pad-count');
  if (count && count.textContent !== String(I.pads())) count.textContent = String(I.pads());
  for (const i of I.starts()) {
    if (!(sess instanceof LocalSession) || ui.screen || i === I.primary ||
        devices.some(d => d.kind === 'pad' && d.i === i)) {
      if (sess) pause();
      continue;
    }
    // A replacement can have a new browser index. Preserve the absent player's hero.
    const vacant = devices.findIndex(d => d.kind === 'pad' && !I.hasPad(d.i));
    if (vacant >= 0) devices[vacant] = { kind: 'pad', i };
    else if (sess.join('ton', 0) >= 0) devices.push({ kind: 'pad', i });
    else note('All four seats are in use.');
  }
  if (ui.screen) { const v = I.menuInput(), p = v & ~menuPad; menuPad = v; if(p&1)ui.adjust(-1); if(p&2)ui.adjust(1); if (p & 8) ui.focus(1); if (p & 4) ui.focus(-1); if (p & 16) ui.press(); if (p & 128) { if (sess && ui.screen === 'pause') pause(); else if (ui.screen !== 'title') ui.back(); } }
}
function events(ev: Ev[], s: State, quiet: boolean): void {
  if (!quiet && ev.length && sess) playEvents(ev, listeners(s, sess.slots, R.views, R.cx, R.cy));
  const origins=viewOrigins(s,R.views,R.cx,R.cy);
  for (const e of ev) {
    const view=nearestView(e,origins);
    R.fx.localEvent(e,s,view,R.biome);
    if (quiet) continue;
    if(e.e==='cutline' && s.phase==='cut' && s.cutId==='pre'+s.cutThen && encounters[s.cutThen]
       && s.cutLine===SCENES[s.cutId].lines.length-1) play('reveal',.8);
    if ((e.e==='swap'||e.e==='spawn') && sess?.slots.includes(Number(e.slot))) {
      H.showKit(Number(e.slot),String(e.h),R.labels(Number(e.slot)),s.tick);
    }
    if (e.e === 'swap' && s.phase === 'hub' && Number(e.slot) === sess?.slots[0]) { save.hero = String(e.h); persist(); }
    if (e.e === 'pdie' || e.e === 'boom') devices.forEach((d, i) => { if(view.slot>=0&&sess?.slots[i]!==view.slot)return; if (d.kind === 'pad' || (i === 0 && d.kind === 'solo')) I.rumble(d.kind === 'pad' ? d.i : I.primary, R.fx.motion(view.slot).rumble); });
  }
}
function tick(): void {
  const c = cur(); if (!c) return; const s0 = c.rb.s; R.mark(s0); frame++;
  const inputs = sess ? devices.map((d,i)=>{
    const bits=I.read(d),p=s0.players[sess!.slots[i]];
    if(c.online||!p||s0.job?.mode==='weekly'||!(bits&8512))return bits;
    const rank=tier(save.book.mastery[p.hero]);
    return bits|(rank<<10)|(rank>=3&&bits&64&&save.book.variations?.includes(p.hero)?32768:0);
  }) : []; I.consume(); if(inputs.some(v=>v&512))H.skipIntro();
  if (sess && paused && !sess.online) return;
  const was = s0.tick, ev = c.update(sess?.online && ui.screen ? [0] : inputs), s = c.rb.s; stall = s.tick === was ? stall + 1 : 0;
  if (sess) {
    const stable = c.online ? c.rb.confirmedState() : s;
    H.confirm(stable);
    const f = stable.result, seats = localParticipants(c,stable);
    if (f && seats.length && settledTick !== f.tick && (!c.online || f.tick <= c.rb.confirmed)) {
      settledTick = f.tick;
      if(!c.online&&f.operation==='studio'&&s.job)ui.checkedSite(s.job.grid);
      if (award(save, f, seats)) persist();
    }
  }
  if (sess && frame%12===0) {
    R.workers=workers(save.book);
    R.lamp=save.book.badge&&Object.values(save.book.runs).some(line=>line.contract);
    R.mastery=save.book.badge?save.book.mastery:{};
    const p=s.players[sess.slots[0]], kit=p&&HERO[p.hero];
    const card=$('#briefing');
    card.hidden=!kit||s.phase==='cut'||!!ui.screen;
    if(c instanceof NetSession)c.syncCrew(save.book.uniforms??[],c.rb.confirmedState().mission,HEROES.map(({id})=>{
      const rank=tier(save.book.mastery[id]);
      return rank>=3&&save.book.variations?.includes(id)?'abc'[rank-3]:String(rank)
    }).join(''));
    const display=presentedState(s,c.online?c.rb.confirmedState():s);
    if(kit && !card.hidden) card.textContent=!display?'Confirming extraction':H.objective(display)+'  /  '+kit.name+'  /  '+R.labels(p.slot).spec+' '+kit.specName+
      (display.mission?' / '+p.lives+' reserves / '+contractStatus(display)+' '+bonus(display.job,display.mission):'');
  }
  events(ev, s, !sess); R.camera(s,sess instanceof NetSession&&sess.watching&&sess.follow>=0?[sess.follow]:sess?.slots??[]); R.fx.update(s); for (const q of chat) q.t--; chat = chat.filter((q) => q.t > 0);
  if (sess instanceof NetSession && isHost(sess) && frame % 300 === 0) sess['link'].send(JSON.stringify({ t: 'info', m: s.mission }));
  if (!sess && (s.phase === 'won' || s.phase === 'hub' || s.tick > 7200)) startDemo();
  const m = !sess ? 'title' : s.phase === 'cut' ? SCENES[s.cutId]?.music ?? 'story' : s.mission === 0 ? 'hub' : s.bossOn && !s.goalDone ? ((s.mission === 32||s.mission===40||s.mission===48) ? 'final' : 'boss') : META[s.mission].music === 'boss' || META[s.mission].music === 'final' ? META[s.mission].biome : META[s.mission].music; if (frame % 10 === 0) { music(m, sess?intensity(s):1); document.body.classList.toggle('cut', !!sess && s.phase === 'cut');
      document.body.classList.toggle('training',!!sess&&s.phase==='hub'&&sess.slots.some(i=>Math.abs(s.players[i].x-1006)<146)); }
  if (sess && s.players[sess.slots[0]] && s.phase === 'hub') { const h = s.players[sess.slots[0]].hat; if (h !== save.hat) { save.hat = h; persist(); } }
}
function draw(a: number): void {
  const c = cur(); if (!c) return; const s = c.rb.s;
  const warning=(ui.screen==='title'||(sess&&s.phase==='won'&&!ui.screen))?store.warning:'';
  if(saveWarning.textContent!==warning){saveWarning.textContent=warning;saveWarning.hidden=!warning;}
  const active = sess && (s.phase === 'play' || s.phase === 'hub');
  narrate(s,sess&&save.opt.speech&&!ui.screen?save.opt.sfx:0);
  soundScene(active ? isPort(s.mission)?'dock':R.biome : ui.screen === 'opts' ? 'hub' : '', !!sess && paused && !sess.online);
  if(frame%3===0) ui.animate(frame);
  R.budget=budget(save.opt,R.views.length);R.fx.quality=R.budget.particles; H.allowFlash=R.budget.flash;
  if (s.phase !== 'cut') R.draw(s, sess ? sess.slots : [], a);
  if (sess) H.draw(s, R.fx, { slots: sess.slots, views:R.views, vw:R.vw, keys:R.labels(sess.slots[0]), names: sess instanceof NetSession ? sess.names : [], ping: sess instanceof NetSession ? sess.rtt : 0, stalled: stall > 30 && sess.online, chat, touch: I.touchSeen, fps, showFps: save.opt.fps, online: sess.online, code: sess instanceof NetSession ? sess.code : '' }, frame);
  else { const h = H.c; h.clearRect(0, 0, 640, 360); h.fillStyle = 'rgba(23,17,31,0.5)'; h.fillRect(0, 0, 640, 360); }
}
let last = 0, acc = 0, ft = 0, fn = 0; const costs: number[] = [];
function loop(t: number): void {
  requestAnimationFrame(loop); let dt = Math.min(250, t - last); last = t; ft += dt; if (++fn === 30) { fps = Math.round(30000 / ft); ft = 0; fn = 0; }
  if (Math.abs(dt - STEP) < 1.5) dt = STEP; // Lock to 60 Hz displays, so motion never beats against the refresh.
  acc += dt; pads(); const t0 = performance.now(); let n = 0; while (acc >= STEP - 0.01 && n++ < 6) { tick(); acc -= STEP; } if (n > 6) acc = 0; draw(Math.min(1, Math.max(0, acc / STEP + (dt === STEP ? 1 : 0)))); costs.push(performance.now() - t0); if (costs.length > 600) costs.shift();
}
// Hidden tabs get no animation frames. Online play must go on, so a timer takes over.
setInterval(() => { if (document.hidden && sess?.online) { const now = performance.now(); let n = Math.min(120, Math.floor((now - last) / STEP)); if (n > 0) last = now; while (n-- > 0) tick(); } }, 16);
document.addEventListener('visibilitychange', () => { if (document.hidden && sess && !sess.online && !ui.screen) pause(); });

I.mountTouch(touchEl); fit(); applyOpts();
loadAssets((p) => { boot.style.setProperty('--p', String(p)); }).then(async () => { await document.fonts?.ready; boot.remove(); startDemo(); title(); requestAnimationFrame((t) => { last = t; loop(t); }); }).catch((e: Error) => { boot.textContent = `Could not load the game. ${e.message}`; });
Object.assign(window, { __rr: { get s() { return cur()?.rb.s; }, get sess() { return sess; }, get fx() { return R.fx; }, R, I, ui, costs, go: (m: number) => { if (sess) { if (sess.online) sess.command({ c: 'go', m }); else launch(sess.rb.s, m); } }, startLocal, play } });
