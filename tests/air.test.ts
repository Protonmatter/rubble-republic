// Second jumps, and explosives that nobody is watching.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from './arena.ts';
import { step } from '../src/sim/step.ts';
import { shoot } from '../src/sim/combat.ts';
import { setHero } from '../src/sim/players.ts';
import { B, cloneState, hashState, packState, unpackState, type Ev, type State } from '../src/sim/state.ts';
import { SHOTS } from '../src/content/weapons.ts';
import { HERO } from '../src/content/heroes.ts';

const run = (s: State, n: number, i = 0): Ev[] => { const all: Ev[] = []; for (let k = 0; k < n; k++) { step(s, [i, 0, 0, 0]); all.push(...s.ev); } return all; };
const ready = (hero: string): State => { const s = arena(); setHero(s.players[0], hero); run(s, 30); assert.ok(s.players[0].ground); return s; };
/** Presses jump n times, each near the top of the last one, and returns the events and the height gained. */
const hops = (s: State, n: number): { ev: Ev[]; up: number } => { const p = s.players[0], y0 = p.y; let top = p.y; const ev: Ev[] = []; for (let i = 0; i < n; i++) { for (let k = 0; k < 16; k++) { ev.push(...run(s, 1, k < 14 ? B.JUMP : 0)); top = Math.min(top, p.y); } } for (let k = 0; k < 30; k++) { ev.push(...run(s, 1)); top = Math.min(top, p.y); } return { ev, up: y0 - top }; };
const count = (ev: Ev[], e: string) => ev.filter((q) => q.e === e).length;

test('every hero can flip once in mid-air, and gets it back on landing', () => {
  for (const h of Object.values(HERO)) {
    const one = hops(ready(h.id), 1).up, s = ready(h.id), two = hops(s, 2);
    assert.equal(count(two.ev, 'djump'), 1, h.id); assert.ok(two.up > one + 24, `${h.id} ${one} ${two.up}`);
    run(s, 90); assert.equal(s.players[0].flip, 0); assert.equal(count(hops(s, 2).ev, 'djump'), 1, `${h.id} again`);
  }
});
test('a third press does nothing, except for Hook and Whisper', () => {
  assert.equal(count(hops(ready('mags'), 3).ev, 'djump'), 1);
  assert.equal(count(hops(ready('hook'), 4).ev, 'djump'), 2);
  const w = hops(ready('whisper'), 4).ev; assert.equal(count(w, 'djump'), 1); assert.equal(count(w, 'dash'), 1);
});
test('jump pressed just before landing is a normal jump, not a wasted flip', () => {
  const s = ready('mags'), p = s.players[0]; run(s, 3, B.JUMP); while (!(p.vy > 2 && 400 - p.y < 12)) run(s, 1);
  const ev = run(s, 8, B.JUMP); assert.equal(count(ev, 'djump'), 0); assert.equal(count(ev, 'jump'), 1);
});
test('a flip in progress survives snapshots and replays the same', () => {
  const s = ready('mags'); run(s, 12, B.JUMP); run(s, 2); run(s, 2, B.JUMP); assert.ok(s.players[0].flip > 0);
  const a = cloneState(s), b = unpackState(packState(s)); run(a, 40, B.R); run(b, 40, B.R); assert.equal(hashState(a), hashState(b));
});
test('everything explosive goes off, however far it falls or flies', () => {
  for (const k of Object.keys(SHOTS)) {
    if (!SHOTS[k].blast) continue;
    // A deep empty shaft: the fall lasts far longer than the weapon's normal flight.
    const s = arena(); s.H = 200; s.t = new Uint8Array(s.W * 200); s.hp = new Uint8Array(s.W * 200); s.bg = new Uint8Array(s.W * 200); s.t.fill(1, s.W * 198); s.hp.fill(9, s.W * 198);
    s.phase = 'play'; s.players[0].inv = 1e9; s.players[0].x = 600; s.players[0].y = 198 * 16; s.ents.length = 0; s.shots.length = 0;
    shoot(s, k, 160, 100, 0.2, 0, SHOTS[k].blast && k.startsWith('e') ? -1 : 0);
    let booms = 0, left = 0; for (let i = 0; i < 900; i++) { step(s, [0, 0, 0, 0]); booms += s.ev.filter((e) => e.e === 'boom').length; left = s.shots.length; if (!left) break; }
    assert.equal(left, 0, `${k} never ended`); assert.ok(booms > 0, `${k} vanished without a blast`);
  }
});
test('an explosive that drops out of the map still goes off, and says whose it was', () => {
  const s = arena(); s.t.fill(0); s.players[0].inv = 1e9; s.shots.length = 0; shoot(s, 'dynamite', 160, 300, 0, 8, 0);
  const ev = run(s, 90).filter((e) => e.e === 'boom'); assert.equal(ev.length, 1); assert.equal(ev[0].own, 0);
});
