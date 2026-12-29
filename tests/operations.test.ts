import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyCmd, step, startJob } from '../src/sim/step.ts';
import { B, hashState, packState, unpackState, type State } from '../src/sim/state.ts';
import { operation, RUSH, gridFrom, type Mode } from '../src/content/operations.ts';
import { award, bookFrom } from '../src/client/progress.ts';
import { destroyTile } from '../src/sim/world.ts';
import { ENEMIES } from '../src/content/enemies.ts';
const monday = Date.UTC(2026, 11, 28);
function job(mode: Mode) {
  const s = newGame(1, undefined, [1]);
  applyCmd(s, { c: 'join', slot: 0 });
  startJob(s, operation(mode, monday));
  return s;
}
function finish(s: State) {
  s.done = s.need;
  s.players[0].out = true;
  s.outT = 1;
  step(s, [0]);
  assert.equal(s.phase, 'won');
  const f = s.result!;
  for (let i = 0; i < 105; i++) step(s, [0]);
  step(s, [B.JUMP]);
  return f;
}
test('weekly job rolls on Monday UTC and old weeks stay separate', () => {
  const week = operation('weekly', monday);
  assert.deepEqual(week, operation('weekly', monday + 604799999));
  assert.notEqual(week.key, operation('weekly', monday - 1).key);
  const s = job('weekly'),
    f = finish(s),
    profile = { book: bookFrom(null), cleared: [5] };
  award(profile, f, [{ slot: 0, joined: 0 }]);
  assert.deepEqual(profile.cleared, [5]);
  assert.ok(Object.keys(profile.book.runs)[0].startsWith(week.key + '/'));
  assert.equal(s.job, null);
  assert.equal(s.phase, 'hub');
  assert.deepEqual(s.cleared, [1]);
});
test('survival lasts two minutes and later waves survive serialization', () => {
  const s = job('survival');
  assert.equal(s.need, 120);
  assert.ok(s.waves.at(-1)!.t > 100);
  s.timer = 6100;
  const peer = unpackState(packState(s));
  for (const q of [s, peer]) step(q, [0]);
  assert.equal(hashState(s), hashState(peer));
  assert.equal(s.goalDone, false);
});
test('rush advances through every boss without changing campaign clears', () => {
  const s = job('rush');
  for (const id of RUSH) {
    assert.equal(s.mission, id);
    assert.equal(s.ents.filter((e) => ENEMIES[e.k].boss).length, id === 30 ? 2 : 1);
    s.time = 119;
    const result = finish(s);
    assert.equal(result.elapsed, 120 * (RUSH.indexOf(id) + 1));
    assert.deepEqual(s.cleared, [1]);
  }
  assert.equal(s.mission, 0);
});
test('dock needs two workers and a falling structure', () => {
  const s = job('dock');
  assert.equal(s.players[0].hero, 'pip');
  const booth = s.props.find((o) => o.k === 'booth')!;
  for (const dx of [-2, 2]) destroyTile(s, (booth.x - 8) / 16 + dx, booth.y / 16 - 1);
  for (let i = 0; i < 25; i++) step(s, [0]);
  assert.equal(s.done, 1);
  assert.equal(s.goalDone, false);
  assert.equal(s.contract, false);
  for (const o of s.props.filter((q) => q.s === 'vip')) {
    Object.assign(s.players[0], { x: o.x, y: o.y, inv: 400 });
    for (let i = 0; i < 22; i++) step(s, [0]);
  }
  assert.equal(s.goalDone, true);
  assert.equal(s.props.filter((p) => p.k === 'ship').length, 1);
});
test('the underground job has a specialist, a drivable rig and a real dig', () => {
  const s = job('dig'),
    p = s.players[0],
    rig = s.props.find((o) => o.k === 'mechsuit')!;
  assert.equal(p.hero, 'etta');
  p.x = rig.x;
  p.y = rig.y;
  step(s, [0]);
  step(s, [B.U]);
  assert.ok(p.mech);
  step(s, [B.MELEE | B.D]);
  assert.ok(s.rubble > 0);
  applyCmd(s, { c: 'retry' });
  assert.equal(s.job?.mode, 'dig');
  assert.equal(s.wipes, 1);
  applyCmd(s, { c: 'go', m: 0 });
  assert.equal(s.job, null);
  assert.equal(p.hero, 'mags');
});
test('construction grid validates, survives retry and cannot earn medals', () => {
  const s = job('yard'),
    grid = '2'.repeat(98);
  assert.equal(gridFrom('spam'), gridFrom(null));
  startJob(s, operation('yard', monday, grid));
  assert.equal(s.job?.grid, grid);
  const before = s.t.slice();
  applyCmd(s, { c: 'retry' });
  assert.deepEqual(s.t, before);
  const profile = { book: bookFrom(null), cleared: [] };
  assert.equal(award(profile, finish(s), [{ slot: 0, joined: 0 }]), false);
  assert.deepEqual(profile.book, bookFrom(null));
});
test('weekly kit ignores hub perks, and going home restores the original rules and seed', () => {
  const s = newGame(44, { diff: 2, lock: false, lives: 0 }, [1, 5]);
  applyCmd(s, { c: 'join', slot: 0 });
  const p = s.players[0];
  p.perk = 'xlife';
  startJob(s, operation('weekly', monday));
  assert.equal(p.lives, 3);
  assert.equal(s.rules.diff, 1);
  applyCmd(s, { c: 'go', m: 0 });
  assert.equal(s.seed, 44);
  assert.equal(s.rules.diff, 2);
});
test('the dock tower can be taken down by primary fire after saving both workers', () => {
  const s = job('dock'),
    p = s.players[0];
  for (const o of s.props.filter((q) => q.s === 'vip')) {
    Object.assign(p, { x: o.x, y: o.y, inv: 400 });
    for (let i = 0; i < 23; i++) step(s, [0]);
  }
  const b = s.props.find((o) => o.k === 'booth')!;
  Object.assign(p, { x: b.x - 128, y: b.y, face: 1 });
  for (let i = 0; i < 120; i++) step(s, [B.FIRE]);
  assert.equal(s.goalDone, true);
  assert.equal(s.contract, true);
});
import { hitPlayer } from '../src/sim/combat.ts';
import { HERO, HEROES } from '../src/content/heroes.ts';
import { enterMech } from '../src/sim/players.ts';
test('specialists have distinct passives for demolition and rig handling', () => {
  for (const k of ['weapon', 'spec', 'pas'] as const) {
    const skills = Object.values(HERO).map((h) => h[k]);
    assert.equal(new Set(skills).size, HEROES.length + 2);
  }
  const d = job('dock'),
    a = d.players[0];
  a.inv = 0;
  hitPlayer(d, a, 'crush');
  assert.ok(a.alive);
  const mine = job('dig'),
    e = mine.players[0];
  enterMech(mine, e);
  assert.equal(e.mech, 36);
});

import {newBot,botInput} from '../src/bot/bot.ts';
test('weekly 2989 uses identical gameplay timing after different waits in the hub',()=>{
 const weekly=operation('weekly',monday+16*604800000);
 const start=(delay:number)=>{
   const s=newGame(1);applyCmd(s,{c:'join',slot:0,hero:'mags',hat:0});
   for(let i=0;i<delay;i++)step(s,[0]);
   startJob(s,weekly);return s;
 };
 for(const delay of [0,30]){
  const a=start(delay),b=start(delay+1),mem=newBot(12);
  for(let i=0;i<930;i++){
    const inputs=[botInput(a,0,mem),0,0,0];
    step(a,inputs);step(b,inputs);
    assert.equal(a.tick+1,b.tick);
    if(i===721 || i%100===0){
      assert.equal(a.players[0].alive,b.players[0].alive);
      assert.deepEqual(a.shots,b.shots);assert.deepEqual(a.t,b.t);assert.deepEqual(a.ents,b.ents);
      assert.equal(a.rng,b.rng);
      assert.equal(a.players[0].x,b.players[0].x);
    }
  }
  applyCmd(a,{c:'retry'});applyCmd(b,{c:'retry'});
  for(let i=0;i<90;i++){step(a,[0]);step(b,[0]);}
  assert.deepEqual(a.ents,b.ents);
  assert.equal(hashState(a),hashState(unpackState(packState(a))));
 }
});
