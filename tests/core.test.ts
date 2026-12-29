import test from 'node:test';
import assert from 'node:assert/strict';
import { isin, rnd } from '../src/sim/math.ts';
import { newGame, step, launch } from '../src/sim/step.ts';
import { cloneState, hashState, packState, unpackState, B, type State } from '../src/sim/state.ts';

const inputsAt = (t: number, seed: number): number[] => { const s = { rng: seed + Math.floor(t / 14) * 977 }; return [0, 1, 2, 3].map(() => Math.floor(rnd(s) * 256)); };
const fresh = (m: number, seed = 5): State => { const s = newGame(seed); for (let i = 0; i < 3; i++) s.players[i].on = true; launch(s, m); while ((s.phase as string) === 'cut') step(s, [s.tick % 2 ? B.SKIP : 0, 0, 0, 0]); return s; };

test('sine table is accurate and exact at the quarter points', () => {
  assert.equal(isin(0), 0); assert.ok(Math.abs(isin(256) - 1) < 1e-9); assert.ok(Math.abs(isin(100) - Math.sin((100 / 1024) * 2 * Math.PI)) < 1e-9);
});
for (const m of [1, 3, 9, 16, 25, 30, 32]) test(`mission ${m}: same inputs give the same hash on every tick`, () => {
  const a = fresh(m), b = fresh(m);
  for (let t = 0; t < 900; t++) { step(a, inputsAt(t, m)); step(b, inputsAt(t, m)); if (t % 50 === 0) assert.equal(hashState(a), hashState(b), `tick ${t}`); }
});
test('restoring a clone and replaying gives the original result', () => {
  const s = fresh(4);
  for (let t = 0; t < 1200; t += 40) {
    const snap = cloneState(s), before = hashState(snap);
    for (let k = 0; k < 40; k++) step(s, inputsAt(t + k, 3));
    assert.equal(hashState(snap), before, 'the snapshot must not be touched by later steps');
    for (let k = 0; k < 40; k++) step(snap, inputsAt(t + k, 3));
    assert.equal(hashState(snap), hashState(s));
  }
});
test('a serialised state resumes identically', () => {
  const s = fresh(24);
  for (let t = 0; t < 400; t++) step(s, inputsAt(t, 9));
  const r = unpackState(packState(s));
  assert.equal(hashState(r), hashState(s));
  for (let t = 400; t < 900; t++) { step(s, inputsAt(t, 9)); step(r, inputsAt(t, 9)); }
  assert.equal(hashState(r), hashState(s));
});
