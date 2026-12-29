import test from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../src/sim/step.ts';
import { damageTile, moveBody, settle, tileAt } from '../src/sim/world.ts';
import { explode } from '../src/sim/combat.ts';
import { T } from '../src/sim/tiles.ts';
import { arena, set } from './arena.ts';
import type { State } from '../src/sim/state.ts';

const run = (s: State, n: number, i = 0) => { for (let k = 0; k < n; k++) step(s, [i, 0, 0, 0]); };

test('cutting the only support drops the structure as one piece', () => {
  const s = arena(); for (let y = 20; y < 25; y++) set(s, 20, y, T.WOOD); for (let x = 18; x < 23; x++) set(s, x, 19, T.WOOD);
  settle(s); assert.equal(s.groups.length, 0, 'a supported tower stays up');
  damageTile(s, 20, 24, 9, 'melee', 0); settle(s); assert.equal(s.groups.length, 1); assert.equal(s.groups[0].cells.length / 4, 9);
  run(s, 60); assert.equal(s.groups.length, 0); assert.equal(tileAt(s, 20, 24), T.WOOD, 'it lands on the floor');
});
test('armour stops weak hits and bedrock stops everything', () => {
  const s = arena(); set(s, 5, 24, T.STEEL); damageTile(s, 5, 24, 2, 'bullet', 0); assert.equal(s.hp[24 * 40 + 5], 10); damageTile(s, 5, 24, 5, 'bullet', 0); assert.equal(s.hp[24 * 40 + 5], 7);
  damageTile(s, 5, 25, 9999, 'blast', 0); assert.equal(tileAt(s, 5, 25), T.BEDROCK);
});
test('sand falls, TNT chains, fire spreads through wood', () => {
  const s = arena(); set(s, 10, 20, T.SAND); s.dq.push(20 * 40 + 10); run(s, 60); assert.equal(tileAt(s, 10, 24), T.SAND);
  for (let x = 14; x < 20; x++) set(s, x, 24, T.TNT); s.players[0].inv = 9999; damageTile(s, 14, 24, 9, 'bullet', 0); run(s, 120); for (let x = 14; x < 20; x++) assert.equal(tileAt(s, x, 24), T.AIR, `TNT at ${x}`);
  for (let x = 24; x < 34; x++) set(s, x, 24, T.WOOD); damageTile(s, 24, 24, 1, 'fire', 0); run(s, 1500); let left = 0; for (let x = 24; x < 34; x++) if (tileAt(s, x, 24) === T.WOOD) left++; assert.ok(left < 4, `${left} wood tiles survived the fire`);
});
test('a falling slab kills what it lands on', () => {
  const s = arena(); for (let x = 3; x < 10; x++) set(s, x, 15, T.ROCK); set(s, 3, 14, T.ROCK); s.dq.push(15 * 40 + 5); s.players[0].inv = 0; run(s, 80); assert.equal(s.players[0].deaths, 1);
});
test('bodies never tunnel or sink at top speed', () => {
  const s = arena(); set(s, 20, 24, T.ROCK); set(s, 20, 23, T.ROCK); const b = { x: 200, y: 400, vx: 15, vy: 7, ground: false, plat: 0 };
  for (let i = 0; i < 40; i++) { b.vx = 15; b.vy = 7; moveBody(s, b, 10, 15); } assert.equal(b.y, 400); assert.equal(b.x, 315);
});
test('one-way planks hold from above and pass from below', () => {
  const s = arena(); for (let x = 4; x < 9; x++) set(s, x, 22, T.PLANK); const p = s.players[0]; p.y = 22 * 16; run(s, 5); assert.equal(p.y, 352); step(s, [8 | 16, 0, 0, 0]); run(s, 30, 8); assert.equal(p.y, 400);
});
test('explosions spare bedrock and cost distance', () => { const s = arena(); for (let x = 12; x < 28; x++) for (let y = 20; y < 25; y++) set(s, x, y, T.DIRT); explode(s, 320, 360, 40, 10, 0); assert.equal(tileAt(s, 20, 22), T.AIR); assert.equal(tileAt(s, 13, 24), T.DIRT); assert.equal(tileAt(s, 20, 25), T.BEDROCK); });
