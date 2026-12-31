// Sessions tie the rollback engine to players: local ones, and remote ones over a WebSocket-like link.
import { Rollback, DELAY } from './rollback.ts';
import { packInput, readInput, PROTOCOL, type Ballot, type ToClient, type ToServer } from './protocol.ts';
import { packState, unpackState, type Ev, type State } from '../sim/state.ts';
import { applyCmd, type Cmd } from '../sim/step.ts';
import { botInput, newBot, type BotMem } from '../bot/bot.ts';

export interface Session { rb: Rollback; online: boolean; slots: number[]; status: string; update(inputs: number[]): Ev[]; command(c: Cmd): void; close(): void }

export class LocalSession implements Session {
  rb: Rollback; online = false; slots: number[] = []; status = ''; private bots = new Map<number, BotMem>();
  constructor(s: State) { this.rb = new Rollback(s); this.rb.local = true; }
  join(hero: string, hat: number, bot = false): number { const slot = this.rb.s.players.findIndex((p) => !p.on); if (slot < 0) return -1; applyCmd(this.rb.s, { c: 'join', slot, hero, hat, bot }); this.rb.on[slot] = true; if (bot) this.bots.set(slot, newBot(slot + 3)); else this.slots.push(slot); return slot; }
  leave(slot: number): void { applyCmd(this.rb.s, { c: 'leave', slot }); this.rb.on[slot] = false; this.bots.delete(slot); this.slots = this.slots.filter((s) => s !== slot); }
  get botSlots(): number[] { return [...this.bots.keys()]; }
  update(inputs: number[]): Ev[] {
    const t = this.rb.s.tick + 1;
    this.slots.forEach((s, i) => this.rb.put(s, t, inputs[i] ?? 0));
    for (const [s, m] of this.bots) this.rb.put(s, t, this.rb.s.phase === 'hub' || this.rb.s.phase === 'won' || this.rb.s.phase === 'cut' ? 0 : botInput(this.rb.s, s, m));
    return this.rb.tick();
  }
  command(c: Cmd): void { applyCmd(this.rb.s, c); }
  close(): void { /* Nothing to release. */ }
}

export interface Link { send(d: string | Uint8Array<ArrayBuffer>): void; close(): void }
export interface NetHooks { onState?(m: string): void; onChat?(slot: number, m: string): void; onErr?(m: string, reason?: 'full'): void; onNames?(names: string[], host: number): void }

export class NetSession implements Session {
  follow=-1;
  lobby:(Ballot|null)[]=[];
  blueprint='';
  promote(){this.say({t:'promote'})}
  share(grid:string){this.say({t:'share',grid})}
  uniforms(ids:string[],kits?:string){this.say({t:'uniform',ids,kits})}
  private lastMission=-1;
  private lastUniforms='';
  syncCrew(ids:string[],m:number,kits:string){
    if(!this.live||this.watching||!this.slots.length)return;
    if(this.host===this.slot && this.lastMission!==m){
      this.lastMission=m;this.say({t:'info',m});
    }
    if(this.lastUniforms!==kits+ids.join(',')){
      this.lastUniforms=kits+ids.join(',');this.uniforms(ids,kits);
    }
  }
  get watching(){return this.slot>=4;}
  ballot(pick:Ballot){this.say({t:'ballot',pick});}
  remove(slot:number){this.say({t:'remove',slot});}
  dispatch(){this.say({t:'dispatch'});}
  joinedTick = -1;
  rb: Rollback; online = true; slots: number[] = []; status = 'Connecting'; slot = -1; code = ''; host = 0; names = ['', '', '', '']; rtt = 0; live = false;
  private adv = [0, 0, 0, 0]; private sent = 0; private hold = 0; private frames = 0; private link: Link; private h: NetHooks; private waiting: ToClient[] = []; private raw: Uint8Array[] = []; lastErr = '';
  constructor(link: Link, s: State, h: NetHooks = {}) { this.link = link; this.rb = new Rollback(s); this.h = h; }
  private say(m: ToServer): void { this.link.send(JSON.stringify(m)); }
  create(name: string, room: string, pub: boolean, pass: string): void { this.say({ t: 'create', v: PROTOCOL, name, room, pub, pass, tick: this.rb.s.tick, m: this.rb.s.mission }); }
  join(name: string, code: string, pass: string, hero: string, hat: number,watch=false): void { this.lastErr = ''; this.say({ t: 'join', v: PROTOCOL, name, code, pass, hero, hat,watch }); }
  chat(m: string): void { this.say({ t: 'chat', m }); }
  command(c: Cmd): void { this.say({ t: 'cmd', cmd: c }); }
  close(): void { this.link.close(); }

  receive(d: string | Uint8Array): void {
    if (typeof d !== 'string') { if (this.live) this.input(d); else this.raw.push(d); return; }
    let m: ToClient; try { m = JSON.parse(d); } catch { return; }
    if (!this.live && (m.t === 'cmd')) { this.waiting.push(m); return; }
    this.control(m);
  }
  private input(d: Uint8Array): void { const f = readInput(d); if (!f || f.slot === this.slot) return; this.adv[f.slot] = f.adv; f.bits.forEach((b, i) => { if (f.first + i > this.rb.last[f.slot]) this.rb.put(f.slot, f.first + i, b); }); }
  private control(m: ToClient): void {
    switch (m.t) {
      case 'joined': this.code = m.code; this.slot = m.slot; this.host = m.host; this.names = m.names; this.status = m.fresh ? 'Hosting' : 'Receiving the world'; this.h.onNames?.(m.names, m.host);
        if (m.fresh) { this.joinedTick = this.rb.s.players[m.slot].joined; this.live = true; this.slots = [m.slot]; this.sent = this.rb.s.tick; } break;
      case 'lobby':this.lobby=m.picks;this.blueprint=m.grid??'';break;
      case 'names': this.names = m.names; this.host = m.host; this.h.onNames?.(m.names, m.host); break;
      case 'needsnap': { const s = this.rb.confirmedState(); this.say({ t: 'snap', to: m.to, tick: s.tick, state: packState(s) }); break; }
      case 'snap': {
        const mine = this.slots.length > 0, keep = this.rb; const s = unpackState(m.state);
        const own: [number, number][] = []; if (mine) for (let t = Math.max(s.tick + 1,this.joinedTick); t <= this.sent; t++) own.push([t, keep.input(this.slot, t)]);
        this.rb.reset(s); for (const [t, c] of m.cmds) if (t > s.tick) this.rb.command(t, c);
        for (const [slot, t, b] of m.log) if (t > s.tick && (!mine || slot !== this.slot || t<this.joinedTick)) this.rb.put(slot, t, b);
        for (const [t, b] of own) this.rb.put(this.slot, t, b);
        this.live = true; for (const w of this.waiting) if (w.t === 'cmd' && !m.cmds.some(([t, c]) => t === w.tick && JSON.stringify(c) === JSON.stringify(w.cmd))) this.control(w); this.waiting = []; for (const r of this.raw) this.input(r); this.raw = [];
        this.status = 'Online'; if (!m.resync) this.say({ t: 'ready' }); else this.h.onState?.('Resynced with host');
        break;
      }
      case 'cmd':
        this.rb.command(m.tick, m.cmd);
        if (m.cmd.c === 'join' && m.cmd.slot === this.slot) { this.follow=-1;this.joinedTick = m.tick; this.slots = [this.slot]; this.sent = m.tick - 1; }
        break;
      case 'chat': this.h.onChat?.(m.slot, m.m); break;
      case 'err': this.lastErr = m.m; this.status = m.m; this.h.onErr?.(m.m, m.reason); break;
      case 'pong': this.rtt = this.rtt ? this.rtt * 0.8 + (now() - m.c) * 0.2 : now() - m.c; break;
      case 'rooms': break;
    }
  }
  /** One 60 Hz update. Sends local input, repairs, and steps. A late joiner runs extra steps to catch up. */
  update(inputs: number[]): Ev[] {
    if (!this.live) return [];
    if (++this.frames % 60 === 0) this.say({ t: 'ping', c: now() });
    const rb = this.rb; let ev: Ev[] = [];
    if (this.slots.length) {
      const to = rb.s.tick + 1 + DELAY, bits: number[] = [], first = this.sent + 1;
      while (this.sent < to && bits.length < 120) { this.sent++; bits.push(this.sent === to ? inputs[0] ?? 0 : bits[bits.length - 1] ?? 0); rb.put(this.slot, this.sent, bits[bits.length - 1]); }
      let far = 0; for (let i = 0; i < 4; i++) if (i !== this.slot && rb.on[i]) far = Math.max(far, rb.s.tick - (rb.last[i] - DELAY));
      if (bits.length) this.link.send(packInput(this.slot, first, far, bits));
      // Frame advantage: whoever is ahead waits a frame now and then.
      let their = -999; for (let i = 0; i < 4; i++) if (i !== this.slot && rb.on[i]) their = Math.max(their, this.adv[i]);
      if (this.hold > 0) this.hold--; else if (their > -999 && (far - their) / 2 > 1.2) { this.hold = 9; return rb.repair(); }
    }
    const lead = Math.max(0, ...[0, 1, 2, 3].filter((i) => i !== this.slot && rb.on[i]).map((i) => rb.last[i] - DELAY)) - rb.s.tick;
    if(this.watching&&lead<1)return rb.repair();
    let n = !this.slots.length ? Math.min(240, Math.max(1, lead - 1)) : lead > 6 ? 3 : 1;
    while (n-- > 0) ev = ev.concat(rb.tick());
    for (let q = rb.nextHash(); q; q = rb.nextHash()) this.say({ t: 'hash', tick: q.tick, h: q.h });
    return ev;
  }
}
const now = (): number => performance.now();
// A future join may reuse a slot occupied in the confirmed snapshot.
export function localParticipants(session:Session,stable:State){
  return session.slots.map(i=>stable.players[i]).filter(p=>p?.on && (!(session instanceof NetSession)||p.joined===session.joinedTick));
}

export const isHost = (s: Session): boolean => !(s instanceof NetSession) || s.slot === s.host;
