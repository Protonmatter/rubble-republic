// The rollback engine against a straight simulation: any arrival pattern must give the same world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rollback } from '../src/net/rollback.ts';
import { applyCmd, newGame, step, type Cmd } from '../src/sim/step.ts';
import { cloneState, hashState } from '../src/sim/state.ts';
type Item = { slot: number; tick: number; bits: number } | { tick: number; cmd: Cmd };
/** Builds a server's message order: inputs per slot in order, peers a little apart, players leaving and joining. */
function stream(seed: number, len: number): Item[] {
  let r = seed; const rnd = (n: number) => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return (r >>> 8) % n; };
  const out: Item[] = [], next = [1, 1, 1, 1], on = [true, true, false, false], held = [0, 0, 0, 0]; let max = 0;
  while (Math.min(...next.filter((_, i) => on[i])) < len) {
    const low = Math.min(...next.filter((_, i) => on[i])), s = rnd(4);
    if (on[s] && next[s] < low + 11) { if (rnd(6) === 0) held[s] = rnd(1024); out.push({ slot: s, tick: next[s], bits: held[s] }); max = Math.max(max, next[s]); next[s]++; }
    if (rnd(160) === 0 && s > 0 && on[s] && next[s] > 2) { on[s] = false; out.push({ tick: next[s], cmd: { c: 'leave', slot: s } }); }
    else if (rnd(60) === 0 && !on[s]) { on[s] = true; next[s] = max + 24; out.push({ tick: next[s], cmd: { c: 'join', slot: s, hero: 'mags' } }); }
    if (rnd(1500) === 0) out.push({ tick: max + 8, cmd: { c: 'go', m: 1 + rnd(2) } });
  }
  return out;
}
const world = () => { const s = newGame(9, { diff: 1, lock: false, lives: 50 }, [1, 2]); applyCmd(s, { c: 'join', slot: 0, hero: 'mags' }); applyCmd(s, { c: 'join', slot: 1, hero: 'ton' }); return s; };
test('any arrival pattern gives the same world as a straight run', () => {
  let checked = 0, back = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const items = stream(seed * 7919, 900), bits = [0, 1, 2, 3].map(() => new Map<number, number>()), cmds = new Map<number, Cmd[]>();
    for (const i of items) if ('cmd' in i) cmds.set(i.tick, [...(cmds.get(i.tick) ?? []), i.cmd]); else bits[i.slot].set(i.tick, i.bits);
    const ref = world(), want = new Map<number, number>(); for (let t = 1; t <= 900; t++) { step(ref, bits.map((b) => b.get(t) ?? 0), cmds.get(t)); want.set(t, hashState(ref)); }
    const rb = new Rollback(world()); let at = 0, r = seed;
    for (let f = 0; f < 6000 && rb.s.tick < 900; f++) {
      r = (Math.imul(r, 69069) + 1) >>> 0; const n = (r >>> 9) % 14 === 0 ? (r >>> 13) % 50 : (r >>> 13) % 3; // Mostly a trickle, sometimes a burst after silence.
      for (let k = 0; k < n && at < items.length; k++) {
        const i = items[at++]; if ('cmd' in i) rb.command(i.tick, structuredClone(i.cmd)); else rb.put(i.slot, i.tick, i.bits);
        if (at % 37 === 0) { const c = rb.confirmedState(); if (c.tick > 0) { assert.equal(hashState(cloneState(c)), want.get(c.tick), `seed ${seed}: a snapshot sent at tick ${c.tick} is final`); checked++; } }
      }
      rb.tick();
    }
    assert.ok(rb.s.tick >= 880, `seed ${seed} finished at ${rb.s.tick}`); back += rb.rollbacks;
  }
  assert.ok(checked > 500 && back > 1000, `${checked} snapshots, ${back} rollbacks`);
});
