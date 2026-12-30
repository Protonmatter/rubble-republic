import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, set } from './arena.ts';
import { B, cloneState, hashState, packState, unpackState } from '../src/sim/state.ts';
import { step } from '../src/sim/step.ts';
import { T } from '../src/sim/tiles.ts';
import { equip, tier } from '../src/sim/tools.ts';

test('cable latches to a breakable wall, second pull cuts it', () => {
  const s = arena(),
    p = s.players[0];
  set(s, 9, 24, T.BRICK);
  equip(s, p, 0);
  assert.equal(p.anchor, 24 * s.W + 9);
  equip(s, p, 0);
  assert.equal(s.t[24 * s.W + 9], 0);
});
test('detonator is a rollback-safe two step action', () => {
  const s = arena(),
    p = s.players[0];
  p.tool = 1;
  p.spec = 4;
  step(s, [B.TAUNT | B.SPEC]);
  assert.ok(p.chargeX > 0);
  assert.equal(p.spec, 4);
  const a = unpackState(packState(s)),
    b = cloneState(s);
  for (const q of [a, b]) {
    for (let i = 0; i < 30; i++) step(q, [0]);
    step(q, [B.TAUNT | B.SPEC]);
  }
  assert.equal(hashState(a), hashState(b));
  assert.equal(a.players[0].chargeX, -1);
});
test('concrete leaves the crew free, magnet redirects scrap', () => {
  const s = arena(),
    p = s.players[0];
  p.tool = 2;
  equip(s, p, 0);
  assert.ok(s.t.includes(T.GRATE));
  assert.equal(s.t[24 * s.W + 6], 0);
  p.tool = 3;
  equip(s, p, 0);
  assert.ok(s.shots.length);
});
test('mastery and chord input are distinct from an ordinary special', () => {
  assert.deepEqual([0, 1, 3, 6, 10, 25].map(tier), [1, 2, 3, 4, 5, 5]);
  const s = arena();
  step(s, [B.TAUNT | B.MELEE]);
  assert.equal(s.players[0].tool, 1);
  assert.equal(s.players[0].melT, 0);
});

test('a held tool modifier survives a hit freeze and release without spending a hero charge', () => {
  const s = arena(),
    p = s.players[0];
  p.tool = 1;
  p.spec = 4;
  step(s, [B.TAUNT]);
  s.stop = 1;
  step(s, [B.TAUNT | B.SPEC]);
  step(s, [0]);
  assert.equal(p.spec, 4);
  assert.ok(p.chargeX > 0);
});
