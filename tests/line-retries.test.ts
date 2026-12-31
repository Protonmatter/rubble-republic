import { test } from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../src/sim/state.ts';
import { applyCmd, loadMission, newGame, startJob, step } from '../src/sim/step.ts';
import { hitProp, hurtEnemy } from '../src/sim/combat.ts';
import { damageTile } from '../src/sim/world.ts';
import { rehearse } from '../src/content/operations.ts';

function crew(site = 0) {
  const s = newGame(1, { diff: 1, lock: true, lives: 3 });
  applyCmd(s, { c: 'join', slot: 0 });
  if (site) loadMission(s, site);
  const p = s.players[0];
  const at = (x: number, y = 24) => Object.assign(p, {
    x: x * 16 + 8, y: y * 16, vx: 0, vy: 0, plat: 0, ground: true, climb: false, inv: 9999,
  });
  const run = (ticks: number, input = 0) => {
    for (let i = 0; i < ticks; i++) step(s, [input]);
  };
  const props = (k: string) => s.props.filter(o => o.k === k);
  const retry = () => applyCmd(s, { c: 'retry' });
  return { s, p, at, run, props, retry };
}

test('46 keeps the first signal route after the second switch and either checkpoint retry', () => {
  for (const [first, row] of [[0, 14], [1, 21]]) {
    const { s, props, at, run, retry } = crew(46);
    const rows = () => s.plats.map(car => car.by / 16);
    hitProp(s, props('target')[first], 99, 0, 1);
    run(3);
    at(57);
    run(3);
    assert.equal(s.cp, 0);
    assert.equal(s.done, 1);
    assert.deepEqual(rows(), [row, row]);
    retry();
    assert.deepEqual(rows(), [row, row]);
    hitProp(s, props('target')[0], 99, 0, 1);
    run(3);
    assert.ok(s.goalDone);
    assert.deepEqual(rows(), [row, row]);
    retry();
    assert.deepEqual(rows(), [row, row]);
    assert.equal(s.route, first + 1);
  }
});

test('47 keeps the advancing demolition rig after retrying with all links restored', () => {
  const { s, props, at, run, retry } = crew(47);
  for (const target of props('target')) hitProp(s, target, 99, 0, 1);
  at(95);
  run(4);
  assert.equal(s.cp, 1);
  assert.ok(s.goalDone);
  retry();
  assert.equal(props('ship').length, 1);
  assert.equal(s.chK, 'paver');
  const start = s.chP;
  run(180);
  assert.ok(s.chP > start);
});

test('Boss Intel retry restores the selected phase even after a kill past a checkpoint', () => {
  for (const [phase, hp] of [[1, 88], [0, 176]]) {
    const { s, at, run, retry, props } = crew();
    startJob(s, rehearse(44, phase));
    at(13);
    run(1);
    assert.equal(s.cp, 0);
    hurtEnemy(s, s.ents.find(e => e.k === 'turnstile')!, 1000, 'crush', 0, 0);
    run(10);
    assert.ok(s.goalDone);
    retry();
    const boss = s.ents.find(e => e.k === 'turnstile');
    assert.deepEqual([s.goalDone, props('ship').length, boss?.burst, boss?.hp], [false, 0, phase, hp]);
  }
});

test('a last-tick change from a door to a drill restarts the crew countdown only once', () => {
  const { s, p, props } = crew();
  applyCmd(s, { c: 'join', slot: 1 });
  const door = props('portal').find(o => o.n === 1)!;
  Object.assign(p, { x: door.x, y: door.y });
  s.players[1].x = 1006;
  step(s, [0, 0]);
  for (let i = 0; i < 179; i++) step(s, [B.U, 0]);
  assert.equal(s.vote, 1);
  assert.equal(s.voteT, 180);
  step(s, [0, B.D | B.SKIP]);
  assert.equal(s.phase, 'hub');
  assert.equal(s.vote, -2);
  for (let i = 0; i < 178; i++) step(s, [0, B.D | B.SKIP]);
  assert.equal(s.phase, 'hub');
  step(s, [0, B.D | B.SKIP]);
  assert.equal(s.job?.key, 'practice-clinic');
});

test('43 remembers broken emergency lights across retries and resets them on a fresh run', () => {
  const { s, at, run, retry } = crew(43);
  at(52);
  run(2);
  assert.equal(s.cp, 0);
  assert.ok(s.contract);
  damageTile(s, 41, 20, 99, 'crush', 0);
  run(10);
  assert.equal(s.contract, false);
  retry();
  run(1);
  assert.equal(s.contract, false);
  loadMission(s, 43);
  run(1);
  assert.ok(s.contract);
});

test('44 cannot recover the bonus by retrying after a brake jam and a broken ladder', () => {
  const { s, at, run, retry } = crew(44);
  at(13);
  run(3);
  at(24);
  const boss = s.ents.find(e => e.k === 'turnstile')!;
  for (let i = 0; i < 210 && !s.contract; i++) run(1, boss.a === 2 ? B.U : 0);
  assert.ok(s.contract);
  assert.equal(s.cp, 0);
  damageTile(s, 18, 22, 99, 'crush', 0);
  run(3);
  assert.equal(s.contract, false);
  retry();
  run(1);
  assert.equal(s.contract, false);
});
