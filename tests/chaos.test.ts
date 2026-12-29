// Toppling, chains, panic, throws, hero melees and hit freeze.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, set } from './arena.ts';
import { launch, newGame, step } from '../src/sim/step.ts';
import { destroyTile, scare, settle, tileAt } from '../src/sim/world.ts';
import { hitProp, shoot, WILD } from '../src/sim/combat.ts';
import { spawnEnemy } from '../src/sim/enemies.ts';
import { setHero } from '../src/sim/players.ts';
import { B, cloneState, freeze, hashState, packState, unpackState, type State } from '../src/sim/state.ts';
import { HERO, MELEE } from '../src/content/heroes.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { rnd } from '../src/sim/math.ts';
import { T } from '../src/sim/tiles.ts';

const run = (s: State, n: number, i = 0, seen?: Set<string>) => { for (let k = 0; k < n; k++) { step(s, [i, 0, 0, 0]); for (const e of s.ev) seen?.add(e.e); } };
/** Two-legged tower: legs at x and x+4, h rows tall, with a deck on top. Stands on row 25. */
const tower = (s: State, x: number, h = 9, k: number = T.WOOD) => { for (let y = 25 - h; y < 25; y++) { set(s, x, y, k); set(s, x + 4, y, k); } for (let i = 0; i < 5; i++) set(s, x + i, 24 - h, k); };
const wide = (): State => { const s = arena(); s.W = 90; s.t = new Uint8Array(2700); s.hp = new Uint8Array(2700); s.bg = new Uint8Array(2700); for (let y = 25; y < 30; y++) for (let x = 0; x < 90; x++) set(s, x, y, T.BEDROCK); return s; };

test('cutting one foot of a tower topples it to that side', () => {
  for (const [foot, tip] of [[30, -1], [34, 1]]) {
    const s = wide(); tower(s, 30); destroyTile(s, foot, 24); settle(s);
    assert.equal(s.groups.length, 1); assert.equal(s.groups[0].tip, tip);
    run(s, 12); assert.ok(s.groups[0].ang < 40, 'it starts slowly');
    const seen = new Set<string>(); run(s, 90, 0, seen); assert.ok(seen.has('crash')); assert.ok(!s.groups.some((g) => g.tip), 'it ends as rubble');
    let left = 0, right = 0; for (let x = 0; x < 90; x++) for (let y = 10; y < 25; y++) if (tileAt(s, x, y)) { if (x < 30) left++; if (x > 34) right++; }
    assert.ok(tip < 0 ? left > 3 && right === 0 : right > 3 && left === 0, `rubble left ${left} right ${right}`);
  }
});
test('a wide house still drops straight and natural ground never topples', () => {
  const s = wide(); for (let x = 30; x < 42; x++) set(s, x, 18, T.WOOD); for (let y = 19; y < 25; y++) set(s, 36, y, T.WOOD); destroyTile(s, 36, 24); settle(s); assert.equal(s.groups[0].tip, 0);
  const g = wide(); for (let y = 12; y < 25; y++) set(g, 40, y, T.DIRT); destroyTile(g, 40, 24); settle(g); assert.equal(g.groups[0].tip, 0);
});
test('a tower that loses both feet falls away from the hero, unless a booth stands under it', () => {
  const s = wide(); tower(s, 30); s.players[0].x = 20 * 16; destroyTile(s, 30, 24); destroyTile(s, 34, 24); settle(s); assert.equal(s.groups[0].tip, 1);
  const q = wide(); tower(q, 30); q.props.push({ id: 99, k: 'booth', x: 32 * 16 + 8, y: 400, vx: 0, vy: 0, ground: true, plat: 0, t: 0, hp: 1, n: 0, w: 14, h: 18, s: '', on: false });
  destroyTile(q, 30, 24); settle(q); assert.equal(q.groups.length, 0); destroyTile(q, 34, 24); settle(q); assert.equal(q.groups[0].tip, 0);
});
test('a ceiling needs to fall before it kills', () => {
  const roof = (gap: number) => { const s = wide(), p = s.players[0]; p.inv = 0; p.x = 640; p.y = 400; const y = 24 - gap; for (let x = 34; x < 47; x++) for (const r of [y, y - 1]) set(s, x, r, T.WOOD); destroyTile(s, 34, y); destroyTile(s, 34, y - 1); settle(s); assert.equal(s.groups.length, 1); return s; };
  const touch = roof(1); run(touch, 5); assert.equal(touch.players[0].deaths, 0, 'time to react'); const high = roof(5); run(high, 60); assert.equal(high.players[0].deaths, 1);
});
test('towers knock each other over like dominoes', () => {
  const s = wide(); for (const x of [20, 29, 38]) tower(s, x, 12); destroyTile(s, 24, 24); let tips = 0;
  for (let i = 0; i < 400; i++) { step(s, [0, 0, 0, 0]); for (const e of s.ev) if (e.e === 'creak' && e.tip) tips++; }
  assert.equal(tips, 3); for (const x of [20, 29, 38]) assert.equal(tileAt(s, x, 14), T.AIR);
});
test('a toppling tower crushes enemies and slow heroes, and throws its guard', () => {
  const s = wide(), p = s.players[0]; tower(s, 30, 10); p.inv = 0; p.x = 40 * 16; const foe = spawnEnemy(s, 'yeti', 42 * 16, 400), top = spawnEnemy(s, 'guard', 32 * 16, 14 * 16);
  destroyTile(s, 34, 24); step(s, [0, 0, 0, 0]); assert.ok(top.toss > 0); run(s, 120); assert.ok(foe.hp <= 0); assert.ok(top.hp <= 0); assert.equal(p.deaths, 1);
});
test('a hanging load drops when its rope is shot and breaks the floor', () => {
  const s = arena(); set(s, 20, 5, T.BEDROCK); for (let x = 16; x < 25; x++) set(s, x, 20, T.WOOD);
  const o = { id: s.nid++, k: 'load', x: 328, y: 220, vx: 0, vy: 0, ground: false, plat: 0, t: 100, hp: 3, n: 0, w: 30, h: 24, s: '', on: false }; s.props.push(o); const e = spawnEnemy(s, 'guard', 328, 320);
  run(s, 5); assert.equal(o.on, false); shoot(s, 'rivet', 310, 150, 9, 0, 0); run(s, 4); assert.equal(o.on, true); run(s, 60); assert.ok(e.hp <= 0); assert.equal(tileAt(s, 20, 20), T.AIR); assert.ok(!s.props.includes(o));
});
test('fuel tanks chain and pipes roll over enemies only', () => {
  const s = wide(), mk = (k: string, x: number, w: number, h: number) => { const o = { id: s.nid++, k, x, y: 400, vx: 0, vy: 0, ground: true, plat: 0, t: 0, hp: 2, n: 0, w, h, s: '', on: false }; s.props.push(o); return o; };
  s.players[0].x = 80; mk('tank', 700, 34, 30); mk('tank', 770, 34, 30); hitProp(s, s.props[0], 9, 0); run(s, 30); assert.equal(s.props.length, 2, 'there is time to run'); run(s, 130); assert.equal(s.props.filter((o) => o.k === 'tank').length, 0);
  const r = mk('roller', 300, 26, 22), e = spawnEnemy(s, 'guard', 380, 400), p = s.players[0]; p.x = 340; p.inv = 0; hitProp(s, r, 9, 0, 1); run(s, 60); assert.ok(e.hp <= 0); assert.ok(p.alive);
});
test('people panic, run from the cause and recover; machines do not', () => {
  const s = wide(), e = spawnEnemy(s, 'temp', 600, 400), m = spawnEnemy(s, 'turret', 640, 400); s.players[0].x = 300; run(s, 2); scare(s, 560, 400, 200, 60); assert.ok(e.fear > 0); assert.equal(m.fear, 0);
  const x = e.x; run(s, 50); assert.ok(e.x > x + 20 || e.stun > 0, 'runs away'); run(s, 140); assert.equal(e.fear, 0);
});
test('a wild shot hurts other enemies', () => { const s = wide(); s.players[0].x = 60; const e = spawnEnemy(s, 'temp', 600, 400); shoot(s, 'epellet', 560, 390, 4, 0, WILD); run(s, 20); assert.ok(e.hp <= 0); });
test('tap to strike, hold to lift, release to throw', () => {
  const s = wide(), p = s.players[0]; s.rules.lock = true; p.x = 400; p.inv = 999; const e = spawnEnemy(s, 'guard', 416, 400), f = spawnEnemy(s, 'temp', 480, 400); for (const q of [e, f]) { q.stun = 60; }
  run(s, 3); run(s, 18, B.MELEE); assert.equal(p.hold, e.id); assert.ok(e.y < p.y - 10, 'carried overhead'); run(s, 20, B.MELEE); assert.equal(p.hold, e.id); run(s, 1); assert.equal(p.hold, 0); assert.ok(e.toss > 0 && e.vx > 4); run(s, 40); assert.ok(f.hp <= 0, 'the thrown guard flattens the temp'); assert.equal(p.kills > 0, true);
  const g = spawnEnemy(s, 'guard', p.x + 15, 400), hp = g.hp; g.stun = 60; run(s, 2); run(s, 2, B.MELEE); run(s, 6); assert.ok(g.hp < hp, 'a tap still strikes'); assert.equal(p.hold, 0);
});
test('every hero has a melee of their own that hurts', () => {
  assert.equal(new Set(Object.values(MELEE).map((m) => m.name)).size, Object.keys(HERO).length);
  for (const id of Object.keys(HERO)) { const s = wide(), p = s.players[0]; s.rules.lock = true; setHero(p, id); p.x = 400; p.inv = 999; const e = spawnEnemy(s, 'guard', 418, 400); e.stun = 90; run(s, 3); const x = e.x; run(s, 1, B.MELEE); run(s, 12); assert.ok(e.hp < e.max || e.hp <= 0, `${id} hurts`); assert.ok(e.hp <= 0 || Math.abs(e.x - x) > 2 || e.stun > 0 || e.burn > 0, id); }
});
test('hits freeze the world briefly, never back to back, and keep the button press', () => {
  const s = arena(); run(s, 2); freeze(s, 3); const t = s.time; run(s, 3); assert.equal(s.time, t); freeze(s, 3); assert.equal(s.stop, 0); run(s, 30); freeze(s, 3); const y = s.players[0].y; run(s, 4, B.JUMP); assert.ok(s.players[0].y < y, 'the jump happens right after the freeze');
});
test('crowds react without breaking the entity table', () => { for (const [k, e] of Object.entries(ENEMIES)) if (e.fear) assert.ok(!e.mech && !e.boss && e.light, k); });
test('all of it survives rollback, late join and the same inputs', () => {
  const make = () => { const s = newGame(9); for (let i = 0; i < 4; i++) s.players[i].on = true; launch(s, 2); while ((s.phase as string) === 'cut') step(s, [s.tick % 2 ? B.SKIP : 0, 0, 0, 0]); for (const x of [33, 43, 84]) destroyTile(s, x, s.t[26 * s.W + x] ? 26 : 29); return s; };
  const at = (t: number) => { const r = { rng: 77 + Math.floor(t / 11) * 31 }; return [0, 1, 2, 3].map(() => Math.floor(rnd(r) * 256) & ~B.L | B.R); };
  const a = make(), b = make(); let tips = 0;
  for (let t = 0; t < 900; t++) {
    if (t % 60 === 0) { const snap = cloneState(a), h = hashState(snap), late = unpackState(packState(a)); for (let k = 0; k < 20; k++) { step(snap, at(t + k)); step(late, at(t + k)); } assert.equal(hashState(snap), hashState(late)); assert.equal(hashState(a), h); }
    step(a, at(t)); step(b, at(t)); if (a.groups.some((g) => g.tip)) tips++; if (t % 30 === 0) assert.equal(hashState(a), hashState(b), `tick ${t}`);
  }
  assert.ok(tips > 0, 'a structure toppled during the run');
});

test('a target broken by its own fall, or hit after its turn, still counts', () => {
  const s = wide();
  const prop = (k: string, x: number, y: number, h = 24) => { const o = { id: s.nid++, k, x, y, vx: 0, vy: 0, ground: false, plat: 0, t: 0, hp: 14, n: 0, w: 30, h, s: '', on: false }; s.props.push(o); return o; };
  s.goal = 'targets'; s.need = 3; s.done = 0;
  s.goalDone = false; prop('target', 400, 100); run(s, 90);
  assert.equal(s.done, 1, 'broken by the fall');
  // The billboard comes first in the list, so the stone load crushes it after its turn.
  const t = prop('target', 800, 400), l = prop('load', 800, 200); l.s = 'stone'; l.on = true;
  run(s, 200);
  assert.ok(!s.props.includes(t)); assert.equal(s.done, 2, 'crushed by a later prop');
});
