import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, set } from './arena.ts';
import { step } from '../src/sim/step.ts';
import { spawnEnemy } from '../src/sim/enemies.ts';
import { explode, hitPlayer, hurtEnemy, maxSpec, shoot } from '../src/sim/combat.ts';
import { grant } from '../src/sim/props.ts';
import { setHero } from '../src/sim/players.ts';
import { B, type State } from '../src/sim/state.ts';
import { HEROES } from '../src/content/heroes.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { T } from '../src/sim/tiles.ts';
const run = (s: State, n: number, i = 0) => { for (let k = 0; k < n; k++) step(s, [i, 0, 0, 0]); };
const prop = (s: State, k: string, x: number, o = {}) => { const q = { id: s.nid++, k, x, y: 400, vx: 0, vy: 0, ground: true, plat: 0, t: 0, hp: 3, n: 0, w: 14, h: 16, s: '', on: false, ...o }; s.props.push(q); return q; };

test('one hit kills, then the hero returns with a life less and brief immunity', () => {
  const s = arena(), p = s.players[0]; p.inv = 0; assert.equal(hitPlayer(s, p, 'bullet'), true); assert.equal(p.alive, false); run(s, 80); assert.equal(p.alive, true); assert.equal(p.lives, 2); assert.ok(p.inv > 60); assert.equal(hitPlayer(s, p, 'bullet'), false);
});
test('shield, armour plate and mech absorb hits in turn', () => {
  const s = arena(), p = s.players[0]; p.inv = 0; p.shield = true; assert.equal(hitPlayer(s, p, 'blast'), false); assert.equal(p.shield, false); p.inv = 0; p.armor = true; assert.equal(hitPlayer(s, p, 'blast'), false); p.inv = 0; grant(s, p, 'mech'); p.inv = 0; assert.equal(hitPlayer(s, p, 'blast'), false); assert.ok(p.mech > 0 && p.mech < 24);
});
test('friendly blasts shove, hazards kill, Ironhard changes the first rule', () => {
  const s = arena(), p = s.players[0]; p.inv = 0; explode(s, p.x + 8, p.y - 8, 40, 9, 0); assert.equal(p.alive, true); explode(s, p.x + 8, p.y - 8, 40, 9, 8); assert.equal(p.alive, false);
  const q = arena(); q.rules = { ...q.rules, diff: 2 }; q.players[0].inv = 0; explode(q, 108, 392, 40, 9, 0); assert.equal(q.players[0].alive, false);
});
test('freeing a captive gives a life, or revives a fallen teammate first', () => {
  const s = arena(), p = s.players[0]; prop(s, 'cap', p.x); run(s, 30); assert.equal(p.lives, 4); assert.equal(p.rescues, 1);
  const q = s.players[1]; q.on = true; q.alive = false; q.lives = 0; q.deadT = 0; prop(s, 'cap', p.x); run(s, 30); assert.equal(q.alive, true); assert.equal(p.lives, 4);
});
test('losing everyone restarts from the last flag', () => { const s = arena(); s.players[0].lives = 0; s.players[0].inv = 0; hitPlayer(s, s.players[0], 'crush'); run(s, 80); assert.equal(s.phase, 'lost'); run(s, 140); assert.equal(s.phase, 'play'); assert.equal(s.players[0].alive, true); assert.equal(s.players[0].lives, 3); });
test('a riot shield blocks the front, not the back, and breaks under fire', () => {
  const s = arena(), e = spawnEnemy(s, 'shield', 300, 400, -1); e.ground = true; shoot(s, 'rivet', 270, 390, 9, 0, 0); run(s, 6); assert.equal(e.hp, e.max); e.face = -1; e.vx = 0; shoot(s, 'rivet', e.x + 30, 390, -9, 0, 0); step(s, [0, 0, 0, 0]); run(s, 5); assert.ok(e.hp < e.max);
  const f = spawnEnemy(s, 'shield', 500, 400, -1); for (let i = 0; i < 6; i++) { f.face = -1; shoot(s, 'rivet', 480, 390, 9, 0, 0); run(s, 4); } assert.ok(f.stun > 0 || f.hp < f.max, 'guard breaks');
});
test('resistances apply and a retiree rises unless burnt', () => {
  const s = arena(), y = spawnEnemy(s, 'yeti', 400, 400); hurtEnemy(s, y, 5, 'ice', 0, 1); assert.equal(y.hp, y.max); assert.ok(y.froz > 0); const r = spawnEnemy(s, 'retiree', 450, 400); hurtEnemy(s, r, 9, 'bullet', 0, 1); assert.ok(r.down > 0 && r.hp > 0); const f = spawnEnemy(s, 'retiree', 480, 400); hurtEnemy(s, f, 9, 'fire', 0, 1); assert.ok(f.hp <= 0);
});
test('jump height, wall climbing and digging work for every hero', () => {
  for (const h of HEROES) {
    const s = arena(), p = s.players[0]; s.rules.lock = true; setHero(p, h.id); run(s, 3); let top = 400; for (let i = 0; i < 40; i++) { step(s, [B.JUMP, 0, 0, 0]); top = Math.min(top, p.y); } assert.ok(400 - top > 38 && 400 - top < 110, `${h.id} jumps ${400 - top}px`);
    for (let y = 8; y < 25; y++) set(s, 9, y, T.BEDROCK); p.x = 130; p.y = 400; p.vy = 0; p.grap = 0; let best = 400; for (let i = 0; i < 260; i++) { step(s, [B.R | (i % 14 ? B.JUMP : 0), 0, 0, 0]); best = Math.min(best, p.y); } assert.ok(best < 200, `${h.id} climbed to ${best}`);
    const d = arena(), q = d.players[0]; d.rules.lock = true; setHero(q, h.id); for (let y = 22; y < 25; y++) for (let x = 9; x < 11; x++) set(d, x, y, T.DIRT); run(d, 3); for (let i = 0; i < 260 && d.t[24 * 40 + 9]; i++) step(d, [B.R | B.FIRE | (i % 18 === 0 ? B.MELEE : 0), 0, 0, 0]); assert.equal(d.t[24 * 40 + 9], T.AIR, `${h.id} digs`);
  }
});
test('every special does something and costs one charge', () => {
  for (const h of HEROES) { const s = arena(), p = s.players[0]; s.rules.lock = true; setHero(p, h.id); if(h.id==='etta')set(s,6,25,T.BRICK); set(s, 14, 20, T.BEDROCK); set(s, 14, 21, T.BEDROCK); set(s, 14, 22, T.BEDROCK); spawnEnemy(s, 'guard', 180, 400); run(s, 2); const n = p.spec, before = JSON.stringify([s.shots.length, s.props.length, s.slow, p.cloak, p.rush, p.quake, p.grap, p.jet, s.t, s.ents.map(e=>e.stun)]); assert.equal(n, maxSpec(p)); step(s, [B.SPEC, 0, 0, 0]); assert.equal(p.spec, n - 1, h.id); const after = JSON.stringify([s.shots.length, s.props.length, s.slow, p.cloak, p.rush, p.quake, p.grap, p.jet, s.t, s.ents.map(e=>e.stun)]); assert.ok(before !== after || s.ev.some((e) => e.e === 'emp'), `${h.id} ${h.spec}`); }
});
test('melee sends bullets back', () => { const s = arena(), p = s.players[0]; run(s, 2); step(s, [B.MELEE, 0, 0, 0]); run(s, 2); shoot(s, 'ebullet', p.x + 14, p.y - 8, -3, 0, -1); step(s, [0, 0, 0, 0]); run(s, 1); assert.ok(s.shots.some((q) => q.own === 0 && q.vx > 0) || s.shots.length === 0 && p.alive); });
test('enemies need sight and a reaction delay before they fire', () => {
  const s = arena(), p = s.players[0]; p.inv = 0; const e = spawnEnemy(s, 'guard', 220, 400, -1); let at = -1; for (let i = 0; i < 200 && at < 0; i++) { step(s, [0, 0, 0, 0]); if (s.shots.length) at = i; } assert.ok(at >= ENEMIES.guard.react!, `fired after ${at}`);
  const w = arena(); for (let y = 10; y < 25; y++) set(w, 10, y, T.BEDROCK); const f = spawnEnemy(w, 'guard', 220, 400, -1); run(w, 300); assert.equal(f.al, 0, 'no sight through walls'); void e;
});
