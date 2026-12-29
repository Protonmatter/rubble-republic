import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyCmd, loadMission, step } from '../src/sim/step.ts';
import { B, freeze, cloneState, hashState, packState, unpackState, type Ev, type State } from '../src/sim/state.ts';
import { shoot, stepShots, explode, hurtEnemy } from '../src/sim/combat.ts';
import { spawnEnemy } from '../src/sim/enemies.ts';
import { arena } from './arena.ts';
import { Fx } from '../src/client/fx.ts';
import { T } from '../src/sim/tiles.ts';
import { FINAL_CLIMB } from '../src/content/campaign.ts';

function mission(id: number) {
  const s = newGame(123);
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, id);
  s.players[0].inv = 100000;
  return s;
}
function advance(s: State, ticks: number, buttons = 0) {
  const events: (Ev & { time: number })[] = [];
  for (let i = 0; i < ticks; i++) {
    step(s, [buttons, 0, 0, 0]);
    for (const e of s.ev) events.push({ ...e, time: s.time });
  }
  return events;
}

test('Mission 10 dispatches the five temp waves at the authored times', () => {
  const s = mission(10);
  const waves = advance(s, 4200).filter(e => e.e === 'wave' && e.k === 'temp');
  assert.deepEqual(waves.map(e => e.time / 60), [6, 12, 27, 41, 53]);
});

for (const k of ['bazooka', 'lob', 'dynamite', 'sticky']) {
  test('Mission 1 rope preserves the explosion of a ' + k, () => {
    const s = mission(1);
    const o = s.props.find(o => o.k === 'load')!;
    s.ev = [];
    shoot(s, k, o.x - 11, o.y - o.h - o.t / 2, 6, 0, 0);
    stepShots(s);
    const fused = k === 'dynamite' || k === 'sticky';
    assert.equal(s.shots.length, fused ? 1 : 0, 'timed charges keep their fuse');
    if (!fused) assert.ok(s.ev.some(e => e.e === 'boom' && e.own === 0), 'impact round bursts on contact');
    const events = [...s.ev, ...advance(s, 160)];
    assert.ok(events.some(e => e.e === 'snap'), 'the rope must break');
    assert.equal(events.filter(e => e.e === 'boom' && e.own === 0).length, 1,
      'the load impact is a separate event from the hero explosive');
  });
}

for (const [button, event] of [[B.JUMP, 'jump'], [B.MELEE, 'swing'], [B.FIRE, 'shot'], [B.TAUNT, 'taunt']] as const) {
  test('a short ' + event + ' tap during hit freeze is delivered once', () => {
    const s = arena();
    advance(s, 5);
    freeze(s, 3);
    advance(s, 2, button);
    advance(s, 1);
    assert.equal(advance(s, 10).filter(e => e.e === event).length, 1);
  });
}
test('a frozen Mission 9 train advances by one movement step when play resumes', () => {
  const s = mission(9);
  const train = s.props.find(o => o.k === 'train' && o.vx > 0)!;
  advance(s, 1);
  const before = train.x;
  freeze(s, 4);
  advance(s, 5);
  assert.equal(s.time, 2);
  assert.equal(train.x - before, train.vx);
});
test('a freeze across the Mission 9 horn does not suppress the warning', () => {
  const s = mission(9);
  advance(s, 628);
  const control = cloneState(s);
  const horns = (state: State) => advance(state, 8).filter(e => e.e === 'horn').length;
  assert.equal(horns(control), 1);
  freeze(s, 4);
  assert.equal(horns(s), 1);
});

for (const method of ['bullet', 'blast']) {
  test('a porter killed by a ' + method + ' releases a bottle that explodes', () => {
    const s = arena();
    const e = spawnEnemy(s, 'porter', 400, 400);
    if (method === 'blast') explode(s, 400, 392, 46, 8, 0);
    else hurtEnemy(s, e, 8, 'bullet', 0, 1);
    assert.equal(e.hp, 0);
    assert.equal(advance(s, 100).filter(e => e.e === 'boom' && e.own === 8).length, 1);
  });
}

test('the Home Turf range supports the move its sign teaches', () => {
  const s = mission(0);
  const dummy = s.ents.find(e => e.k === 'dummy')!;
  const { x, y } = dummy;
  Object.assign(s.players[0], { x: dummy.x - 14, y: dummy.y, face: 1 });
  advance(s, 5);
  const events = [...advance(s, 30, B.MELEE), ...advance(s, 2)];
  assert.deepEqual(events.filter(e => ['grab', 'throw'].includes(e.e)).map(e => e.e), ['grab', 'throw']);
  advance(s, 190);
  assert.deepEqual([dummy.x, dummy.y, dummy.hp], [x, y, dummy.max]);
  assert.equal(s.players[0].kills, 0);
  assert.ok(advance(s, 15, B.MELEE).some(e => e.e === 'grab'), 'ready for another throw');
});

test('faraway tile breaks leave the local particle budget available', () => {
  const fx = new Fx();
  fx.event({ e: 'brk', x: 2100, y: 400, m: T.WOOD }, arena(), 100, 400, 'city');
  assert.equal(fx.bits.length, 0);
});

test('Mission 7 checkpoint retry retains exactly the surviving targets', () => {
  const s = mission(7);
  const target = s.ents.find(e => e.mark)!;
  hurtEnemy(s, target, 100, 'bullet', 0, 1);
  advance(s, 3);
  s.cp = 0;
  applyCmd(s, { c: 'retry' });
  advance(s, 2);
  assert.equal(s.done, 1);
  assert.equal(s.ents.filter(e => e.mark).length, 2);
});
test('two players cannot lift one enemy twice and the throw replays from a snapshot', () => {
  const s = arena();
  applyCmd(s, { c: 'join', slot: 1 });
  const e = spawnEnemy(s, 'guard', 116, 400);
  e.stun = 70;
  advance(s, 4);
  for (let i = 0; i < 15; i++) step(s, [B.MELEE, B.MELEE, 0, 0]);
  assert.equal(s.players.filter(p => p.hold === e.id).length, 1);
  const replay = unpackState(packState(s));
  advance(s, 60);
  advance(replay, 60);
  assert.equal(hashState(s), hashState(replay));
});

test('a freeze remembers a second press and the direction of a tap across rollback', () => {
  const s = arena();
  applyCmd(s, { c: 'join', slot: 1 });
  advance(s, 4);
  step(s, [B.JUMP, 0]);
  freeze(s, 3);
  step(s, [0, 0]);
  step(s, [B.JUMP, B.D | B.MELEE]);
  const late = unpackState(packState(s));
  for (const state of [s, late]) {
    const events = advance(state, 5);
    assert.equal(events.filter(e => e.e === 'djump').length, 1);
    assert.ok(events.some(e => e.e === 'swing' && e.slot === 1 && e.v === 2));
  }
  assert.equal(hashState(s), hashState(late));
});

test('holding a jump through a freeze does not spend the flip', () => {
  const s = arena();
  advance(s, 4);
  advance(s, 2, B.JUMP);
  freeze(s, 3);
  assert.ok(!advance(s, 10, B.JUMP).some(e => e.e === 'djump'));
});

test('a distant player blast still has feedback and local debris is visible', () => {
  const fx = new Fx(), s = arena();
  fx.event({ e: 'brk', x: 140, y: 400, m: T.WOOD }, s, 100, 400, 'city');
  assert.ok(fx.bits.length > 0);
  fx.event({ e: 'boom', x: 2100, y: 400, r: 52, own: 0 }, s, 100, 400, 'city');
  assert.equal(fx.booms.filter(b => b.own === 0).length, 1);
});

test('Rainmaker signals the volley before any projectiles, with a launcher at recovery',()=>{
 const s=mission(11),p=s.players[0];
 const flag=s.props.find(o=>o.k==='cp')!;
 assert.ok(s.props.some(o=>o.s==='bazooka'&&o.x>flag.x&&o.x-flag.x<=48));
 const boss=s.ents.find(e=>e.k==='rainmaker')!;
 p.x=boss.x-110;s.bossOn=true;boss.a=0;boss.st=1;boss.burst=0;boss.t=1;
 step(s,[0]);assert.ok(s.ev.some(e=>e.e==='btell'&&e.act==='volley'));
 advance(s,29);assert.equal(s.shots.length,0);
 assert.ok(advance(s,22).some(e=>e.e==='eshot'&&e.k==='ebullet'));
});
test('Mother Compost gives a dry route to fire after retry',()=>{
 const s=mission(26),flag=s.props.find(o=>o.k==='cp')!;
 s.cp=flag.n;applyCmd(s,{c:'retry'});
 const flame=s.props.find(o=>o.s==='flame'&&o.x>flag.x&&o.x-flag.x<=48)!;
 assert.ok(flame.x-flag.x<=48);
 for(let x=flag.x;x<=flame.x;x+=16)assert.notEqual(s.t[(flag.y/16-1)*s.W+Math.floor(x/16)],T.ACID);
});

/** Places the first player on a tile, with nobody around to interfere. */
function stand(s: State, x: number, y: number) {
  s.ents = [];
  Object.assign(s.players[0], { x: x * 16 + 8, y: y * 16, vx: 0, vy: 0, alive: true, climb: false });
  return s.players[0];
}
test('the last turn of the final climb reaches the roof on foot, by ladder, by wall or the long way round', () => {
  const top = 18 * 16 + 1;
  const ladder = mission(32), a = stand(ladder, 32, 23);
  for (let i = 0; i < 200 && a.y > 17 * 16 + 8; i++) step(ladder, [B.U]);
  advance(ladder, 40, B.R);
  assert.ok(a.y <= top && a.ground, 'holding up, then right, ends on the roof');

  const broken = mission(32), b = stand(broken, 33, 23);
  for (let y = 17; y < 23; y++) broken.t[y * broken.W + 32] = T.AIR;
  for (let i = 0; i < 240 && b.y > top; i++) step(broken, [B.L | B.U | (i % 40 < 15 ? B.JUMP : 0)]);
  assert.ok(b.y <= top, 'the wall still works without the ladder');

  const ledge = mission(32), c = stand(ledge, 32, 23);
  advance(ledge, 600, B.R);
  assert.ok(c.x > 80 * 16, 'nothing blocks the ledge');
});
test('the final arrow and marker point at the ladder', () => {
  const s = mission(32);
  for (let y = 17; y < 30; y++) assert.equal(s.t[y * s.W + FINAL_CLIMB], T.LADDER);
});
test('the first cave has a covered way up that does not swallow guards or passers-by', () => {
  const start = mission(1);
  advance(start, 120);
  assert.equal(start.ents.filter(e => e.k === 'guard' && e.x > 64 * 16 && e.x < 76 * 16 && e.y > 25 * 16).length, 0);

  const s = mission(1), p = stand(s, 66, 24);
  let low = 0;
  for (let i = 0; i < 240 && p.x < 73 * 16; i++) { step(s, [B.R]); low = Math.max(low, p.y); }
  assert.ok(p.x >= 73 * 16 && low <= 24 * 16 + 1, 'the surface is walkable');

  const down = mission(1), d = stand(down, 71, 24);
  advance(down, 5);
  advance(down, 2, B.D | B.JUMP);
  advance(down, 120, B.D);
  assert.ok(d.y > 30 * 16, 'down and jump opens the shaft');
  for (let i = 0; i < 240 && !(d.ground && d.y <= 24 * 16 + 1); i++) step(down, [B.U | (i % 30 < 15 ? B.JUMP : 0)]);
  assert.ok(d.y <= 24 * 16 + 1, 'and it leads back up');
});
test('the ladder under the first bridge ends beside the captive, not on the spikes', () => {
  const s = mission(3), p = stand(s, 40, 23);
  s.players[0].inv = 0;
  advance(s, 5);
  assert.ok(p.ground && p.y < 24 * 16, 'the bridge has no hole');
  advance(s, 2, B.D | B.JUMP);
  advance(s, 240, B.D);
  assert.ok(p.alive && p.ground);
  assert.equal(Math.round(p.y / 16), 29);
  const saved = s.saved;
  for (let i = 0; i < 60 && p.x < 42 * 16; i++) step(s, [B.R]);
  advance(s, 60);
  assert.equal(s.saved, saved + 1, 'the captive is within reach');
  while (p.x > 40 * 16 + 9) step(s, [B.L]);
  for (let i = 0; i < 300 && !(p.ground && p.y < 24 * 16); i++) step(s, [B.U | (i % 30 < 15 ? B.JUMP : 0)]);
  assert.ok(p.alive && p.y < 24 * 16, 'and climbs back to the bridge');
});
test('cable transfer has a landing and a boardable return after missing the first car',()=>{
 const s=mission(19),car=s.plats.find(q=>q.k==='cable')!,p=s.players[0];
 assert.equal(s.t[25*s.W+34],T.CONCRETE);
 s.ents=[];p.x=35*16+8;p.y=25*16;
 advance(s,90);assert.ok(p.ground);
 for(let t=0;t<500&&car.dir!==-1;t++)step(s,[0]);
 p.x=car.x;p.y=car.y-3;p.vx=p.vy=0;
 advance(s,12);assert.equal(p.plat,car.id);
});

test('throw lesson has a safe practice target and the bridge has two independent approaches',()=>{
 const one=mission(1),three=mission(3);
 assert.ok(one.ents.some(e=>e.k==='dummy' && Math.abs(e.x/16-47)<3));
 assert.ok(three.props.some(o=>o.k==='load'&&o.x<52*16));
 assert.equal(three.props.filter(o=>o.s==='vip').length,3);
 assert.ok(three.t[26*three.W+40]===T.LADDER);
});

import {killPlayer} from '../src/sim/combat.ts';
test('cause follows the confirmed seat through serialization and clears on respawn',()=>{
 const s=mission(11),copy=cloneState(s);
 killPlayer(s,s.players[0],'bullet');
 assert.equal(unpackState(packState(s)).players[0].lastCause,'bullet');
 assert.equal(copy.players[0].lastCause,'');
 advance(s,90);assert.equal(s.players[0].lastCause,'');
});

test('M13 a fall through the last bridge leaves a short jump back to the road', () => {
  const s = mission(13), p = stand(s, 187, 23);
  for (let x = 184; x < 189; x++) s.t[23 * s.W + x] = T.AIR;
  advance(s, 90);
  assert.ok(p.alive && p.ground && p.y === 26 * 16);
  advance(s, 18, B.R | B.JUMP);
  advance(s, 17, B.R);
  advance(s, 35);
  assert.ok(p.ground && p.x > 189 * 16 && p.y <= 26 * 16);
});

test('M19 missing the second car leaves a way back to the transfer on foot', () => {
  const s = mission(19), p = stand(s, 42, 25);
  s.plats = [];
  advance(s, 90);
  assert.ok(p.alive && p.ground && p.y === 30 * 16);
  advance(s, 18, B.L | B.JUMP);
  advance(s, 2, B.L);
  advance(s, 32, B.L | B.JUMP);
  advance(s, 15);
  assert.ok(p.alive && p.ground && p.y <= 25 * 16 && p.x < 39 * 16);
});

test('M19 a short landing under the third cable still reaches the middle transfer', () => {
  const s = mission(19), p = stand(s, 78, 22);
  s.plats = [];
  advance(s, 90);
  assert.ok(p.alive && p.ground && p.y === 27 * 16);
  advance(s, 19, B.R | B.JUMP);
  advance(s, 5, B.R);
  advance(s, 35);
  assert.ok(p.alive && p.ground && p.y === 24 * 16 && p.x >= 80 * 16);
});
