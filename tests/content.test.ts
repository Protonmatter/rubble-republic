import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, launch, newGame, step } from '../src/sim/step.ts';
import { MISSIONS, heroesFor, unlockedTo } from '../src/content/campaign.ts';
import { HEROES } from '../src/content/heroes.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { SHOTS, WEAPONS } from '../src/content/weapons.ts';
import { SCENES, SPEAKERS } from '../src/content/story.ts';
import { MATS, SOLID } from '../src/sim/tiles.ts';
import { hashState } from '../src/sim/state.ts';
import { rnd } from '../src/sim/math.ts';

test('40 missions, each with its own novelty, name and reward', () => {
  assert.equal(MISSIONS.length, 40); for (const k of ['name', 'novelty', 'reward', 'brief'] as const) assert.equal(new Set(MISSIONS.map((m) => m[k])).size, 40, k);
  assert.equal(heroesFor(MISSIONS.map((m) => m.id)).length, HEROES.length, 'every hero can be unlocked'); assert.equal(unlockedTo([1, 2, 4]), 3);
});
test('no two heroes share a weapon, special or passive', () => { for (const k of ['weapon', 'spec', 'pas', 'specName', 'pasName'] as const) assert.equal(new Set(HEROES.map((h) => h[k])).size, 18, k); });
test('tables only point at things that exist', () => {
  for (const [k, w] of Object.entries(WEAPONS)) assert.ok(SHOTS[w.shot], k); for (const [k, e] of Object.entries(ENEMIES)) if (e.shot) assert.ok(SHOTS[e.shot], k);
  for (const [id, s] of Object.entries(SCENES)) { assert.match(id, /^(pre|post)\d+$/); for (const l of s.lines) { assert.ok(l.w in SPEAKERS, `${id} ${l.w}`); assert.match(l.t, /^[\x20-\x7e]+$/, id); assert.ok(l.t.length < 260); } }
});
test('maps are different from each other', () => {
  const sig = MISSIONS.map((m) => { const b = buildLevel(m.id); return { id: m.id, foes: new Set(b.ents.map((e) => e.k)), str: `${b.W}x${b.H}:` + Array.from({ length: 64 }, (_, i) => b.t[Math.floor((i / 64) * b.t.length + 7)]).join('') }; });
  assert.equal(new Set(sig.map((s) => s.str)).size, 40);
});
for (const m of MISSIONS) test(`map ${m.id} is sound: supported, in bounds, start and exit clear`, () => {
  const b = buildLevel(m.id), at = (x: number, y: number) => b.get(x, y);
  assert.ok(!SOLID[at(b.start.x, b.start.y - 1)], 'start is clear'); assert.ok(!SOLID[at(b.exit.x, b.exit.y - 1)], 'exit is clear'); assert.ok(SOLID[at(b.exit.x, b.exit.y)] || at(b.exit.x, b.exit.y) === 9, 'exit has a floor');
  for (const e of b.ents) { assert.ok(ENEMIES[e.k], e.k); assert.ok(e.x > 0 && e.x < b.W && e.y > 0 && e.y <= b.H, `${e.k} ${e.x},${e.y}`); if (!ENEMIES[e.k].boss) assert.ok(!SOLID[at(e.x, e.y - 1)], `${e.k} buried at ${e.x},${e.y}`); }
  for (const p of b.props) if (['cap', 'spire', 'key', 'cp', 'target', 'crate'].includes(p.k)) assert.ok(!SOLID[at(p.x, p.y - 1)], `${p.k} buried at ${p.x},${p.y}`);
  // Nothing may float at load, or the first shot nearby would drop it by surprise.
  const seen = new Uint8Array(b.t.length); for (let i = 0; i < b.t.length; i++) { if (!b.t[i] || seen[i] || MATS[b.t[i]].fluid || MATS[b.t[i]].falls) continue; const q = [i]; seen[i] = 1; let held = false; for (let n = 0; n < q.length; n++) { const c = q[n], x = c % b.W, y = (c - x) / b.W; if (x === 0 || x === b.W - 1 || y === b.H - 1 || b.t[c] === 5 || b.t[c] === 22) held = true; for (const d of [x > 0 ? c - 1 : -1, x < b.W - 1 ? c + 1 : -1, c - b.W, c + b.W]) if (d >= 0 && d < b.t.length && b.t[d] && !seen[d] && !MATS[b.t[d]].fluid) { seen[d] = 1; q.push(d); } } if (q.length > 14) assert.ok(held, `floating ${MATS[b.t[i]].name} x${q.length} at ${i % b.W},${Math.floor(i / b.W)}`); }
});
test('four players mashing buttons cannot break any mission', { timeout: 120000 }, () => {
  for (const m of MISSIONS) {
    const s = newGame(900 + m.id, { diff: m.id % 3, lock: false, lives: 9 }, MISSIONS.map((q) => q.id)); for (const p of s.players) p.on = true; launch(s, m.id); const r = { rng: m.id }; let inp = [0, 0, 0, 0], worst = 0;
    for (let t = 0; t < 2400; t++) { if (t % 9 === 0) inp = inp.map(() => { let v = Math.floor(rnd(r) * 1024); if (rnd(r) < 0.7) v = (v & ~1) | 2; return v; }); const a = performance.now(); step(s, inp); worst = Math.max(worst, performance.now() - a);
      for (const p of s.players) assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy), `m${m.id} t${t} player NaN`); if (t % 60 === 0) { for (const e of s.ents) assert.ok(Number.isFinite(e.x + e.y + e.hp), `m${m.id} ${e.k} NaN`); assert.ok(s.ents.length < 80 && s.shots.length < 400 && s.fires.length <= 140 && s.props.length < 160, `m${m.id} sizes ${s.ents.length} ${s.shots.length} ${s.props.length}`); } }
    assert.ok(hashState(s) >= 0);
  }
});
