// Rollback engine. Holds the timeline: inputs, commands, snapshots. Knows nothing about sockets or the DOM.
import { step, type Cmd } from '../sim/step.ts';
import { cloneState, hashState, type Ev, type State } from '../sim/state.ts';
export const DELAY = 2, WINDOW = 12, KEEP = 64, HASH_EVERY = 120;
const RING = 2048;
const confirmedCues = new Set(['pdie', 'won', 'goal', 'lost', 'ship', 'cp', 'rescue']);
const outcome = (e: Ev) => confirmedCues.has(e.e);
const key = (e: Ev): string => `${e.e}|${Math.round(e.x / 4)}|${Math.round(e.y / 4)}|${e.slot ?? ''}|${e.k ?? ''}`;

export class Rollback {
  s: State; delay = DELAY;
  private bits = [0, 1, 2, 3].map(() => new Uint16Array(RING));
  private tag = [0, 1, 2, 3].map(() => new Int32Array(RING).fill(-1));
  /** Highest tick with a real input, per slot. Every tick at or below it is known. */
  last = [0, 0, 0, 0]; from = [0, 0, 0, 0]; private left = [0, 0, 0, 0]; on = [false, false, false, false];
  private cmds = new Map<number, Cmd[]>(); private snaps = new Map<number, State>(); private seen = new Map<number, string[]>();
  private outcomes=new Map<number,Ev[]>();
  private dirty = Infinity; private hashed = 0;
  rollbacks = 0; resimmed = 0; local = false;
  constructor(s: State) { this.s = s; this.reset(s); }

  /** Adopts a state as confirmed history. */
  reset(s: State): void {
    this.s = s; this.snaps.clear(); this.seen.clear(); this.outcomes.clear(); this.dirty = Infinity; this.snaps.set(s.tick, cloneState(s));
    for (let i = 0; i < 4; i++) { this.on[i] = s.players[i].on; this.last[i] = s.tick; this.from[i] = 0; this.left[i] = 0; this.tag[i].fill(-1); }
    for (const t of [...this.cmds.keys()]) if (t <= s.tick) this.cmds.delete(t);
    this.hashed = Math.floor(s.tick / HASH_EVERY) * HASH_EVERY;
  }
  /** The value used for a slot at a tick: real if known, else the last real one. */
  input(slot: number, tick: number): number {
    // A replay may reach back to before a player left, or before the slot was taken again. Those inputs still count.
    if (!this.on[slot] || tick < this.from[slot]) return tick < this.left[slot] && this.tag[slot][tick % RING] === tick ? this.bits[slot][tick % RING] : 0;
    if (this.tag[slot][tick % RING] === tick) return this.bits[slot][tick % RING];
    const l = this.last[slot]; return l > 0 && this.tag[slot][l % RING] === l ? this.bits[slot][l % RING] & ~0x63d0 : 0; // Predict held moves, never repeated taps.
  }
  put(slot: number, tick: number, bits: number): void {
    if (tick <= this.last[slot] && this.tag[slot][tick % RING] === tick) return;
    if (tick <= this.s.tick && this.input(slot, tick) !== bits) this.dirty = Math.min(this.dirty, tick);
    // A new "last real" value also changes predictions for the ticks after it.
    if (tick < this.s.tick && tick > this.last[slot]) { const l = this.last[slot], was = l > 0 && this.tag[slot][l % RING] === l ? this.bits[slot][l % RING] & ~0x63d0 : 0; if (was !== (bits & ~0x63d0)) this.dirty = Math.min(this.dirty, tick + 1); }
    this.bits[slot][tick % RING] = bits; this.tag[slot][tick % RING] = tick; this.last[slot] = Math.max(this.last[slot], tick);
  }
  command(tick: number, c: Cmd): void {
    const l = this.cmds.get(tick) ?? []; l.push(c); this.cmds.set(tick, l);
    if (c.c === 'join') { this.on[c.slot] = true; this.from[c.slot] = tick; this.last[c.slot] = tick - 1; }
    if (c.c === 'leave') { this.on[c.slot] = false; this.left[c.slot] = tick; }
    if (tick <= this.s.tick) this.dirty = Math.min(this.dirty, tick);
  }
  /** Every slot's input is known up to and including this tick, and history up to it is already repaired. */
  get confirmed(): number { let m = this.local ? this.s.tick : this.dirty - 1; for (let i = 0; i < 4; i++) if (this.on[i]) m = Math.min(m, this.last[i]); return m === Infinity ? this.s.tick : m; }
  get stalled(): boolean { return this.s.tick - this.confirmed >= WINDOW; }

  private advance(): Ev[] {
    const t = this.s.tick + 1;
    step(this.s, [this.input(0, t), this.input(1, t), this.input(2, t), this.input(3, t)], this.cmds.get(t));
    if (!this.local) { this.snaps.set(t, cloneState(this.s)); this.snaps.delete(t - KEEP); this.cmds.delete(t - KEEP * 4); }
    if (this.local) return this.s.ev;
    const old = this.seen.get(t), ks = this.s.ev.map(key);
    let fresh = this.s.ev;
    if (old) { const left = old.slice(); fresh = this.s.ev.filter((_, i) => { const j = left.indexOf(ks[i]); if (j >= 0) { left.splice(j, 1); return false; } return true; }); this.seen.set(t, old.concat(fresh.map(key))); } else this.seen.set(t, ks);
    this.seen.delete(t - KEEP);
    // Replace predicted announcements on every re-simulation, even if the
    // corrected tick now has no result. Keep weapon feedback immediate.
    const pending=this.s.ev.filter(outcome);
    if(pending.length)this.outcomes.set(t,pending);
    else this.outcomes.delete(t);
    return fresh.filter(e=>!outcome(e));
  }
  private announcements():Ev[]{
    if(!this.outcomes.size)return [];
    const events:Ev[]=[],through=Math.min(this.s.tick,this.confirmed);
    for(const t of [...this.outcomes.keys()].sort((a,b)=>a-b)){
      if(t>through)break;
      events.push(...this.outcomes.get(t)!);
      this.outcomes.delete(t);
    }
    return events;
  }
  /** Repairs history if needed, then moves one tick forward unless stalled or told to hold. Returns events to present. */
  tick(hold = false): Ev[] {
    let ev = this.repair();
    if (!hold && !this.stalled) ev = ev.concat(this.advance());
    return ev.concat(this.announcements());
  }
  repair(): Ev[] {
    if (this.dirty > this.s.tick) { this.dirty = Infinity; return this.announcements(); }
    const to = this.s.tick; let at = this.dirty - 1; this.dirty = Infinity;
    let snap = this.snaps.get(at);
    while (!snap && at < to) snap = this.snaps.get(++at); // Older than history: a desync that the hash check will repair.
    if (!snap) return [];
    this.s = cloneState(snap); this.rollbacks++; this.resimmed += to - at;
    let ev: Ev[] = []; while (this.s.tick < to) ev = ev.concat(this.advance());
    return ev.concat(this.announcements());
  }
  /** A state no future input can change. */
  confirmedState(): State { const c = Math.min(this.confirmed, this.s.tick); for (let t = c; t > c - KEEP; t--) { const s = this.snaps.get(t); if (s) return s; } return this.s; }
  /** Next hash to report, once its tick is confirmed. */
  nextHash(): { tick: number; h: number } | null {
    const t = this.hashed + HASH_EVERY; if (this.confirmed < t || this.s.tick < t) return null;
    this.hashed = t; const s = this.snaps.get(t); return s ? { tick: t, h: hashState(s) } : null;
  }
}
