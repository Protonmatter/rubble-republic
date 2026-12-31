import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railway } from '../src/content/railway.ts';
import { remix } from '../src/content/break.ts';
import { applyCmd, loadMission, newGame, startJob, step } from '../src/sim/step.ts';
import { botInput, newBot } from '../src/bot/bot.ts';
import { HEROES } from '../src/content/heroes.ts';
import { MATS, T } from '../src/sim/tiles.ts';
import { B, type Prop, type State } from '../src/sim/state.ts';
import { contractStatus, progressLabel } from '../src/content/contracts.ts';
import { damageTile } from '../src/sim/world.ts';

const SURFACE = 24;
const TRENCH_FLOOR = 31;
const missions = [41, 42, 43, 45, 46, 47];

test('railway missions are crowded and every service room has a way in and out', () => {
  for (const id of missions) {
    const b = railway(id);
    assert.ok((b.ents.length / b.W) * 40 >= 4.5, `site ${id} is too empty`);
    let rooms = 0;
    for (let x = 1; x < b.W; x++) {
      const open = (at: number) => !MATS[b.get(at, TRENCH_FLOOR - 1)].solid;
      if (!open(x) || open(x - 1)) continue;
      let end = x;
      while (open(end)) end++;
      const hatches = Array.from({ length: end - x }, (_, i) => x + i).filter(
        (at) => b.get(at, SURFACE) === T.PLANK,
      );
      assert.equal(hatches.length, 1, `site ${id} room at ${x}`);
      for (let y = SURFACE + 1; y < TRENCH_FLOOR; y++) assert.equal(b.get(hatches[0], y), T.LADDER);
      rooms++;
    }
    assert.ok(rooms >= 3, `site ${id} has ${rooms} rooms`);
  }
});

test('railway ground can be dug, except under machinery and the marked span', () => {
  for (let id = 41; id <= 48; id++) {
    const b = railway(id),
      fixed = new Set<number>();
    for (const o of b.props)
      if (['ticket', 'live', 'leak', 'lever', 'box', 'coupler', 'clamp'].includes(o.k))
        for (const d of [-1, 0, 1]) fixed.add(o.x + d);
    for (let x = id === 42 ? 37 : 1; x < b.W - 1; x++)
      assert.equal(b.get(x, SURFACE) === T.BEDROCK, fixed.has(x), `site ${id} column ${x}`);
  }
});

test('a teammate stuck on debris still notices when its passenger rides a train', () => {
  const s = newGame(
    193 + 45,
    { diff: 1, lock: false, lives: 3 },
    Array.from({ length: 48 }, (_, i) => i + 1),
  );
  const mem = newBot(194);
  s.players[0].on = true;
  s.players[0].start = HEROES[45 % 3].id;
  startJob(s, remix(45, 0, true));
  while (s.tick < 9000 && s.phase !== 'won') step(s, [botInput(s, 0, mem), 0, 0, 0]);
  assert.equal(s.phase, 'won');
});

function railwayRun(id: number) {
  const s = newGame(1, { diff: 1, lock: true, lives: 3 });
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, id);
  s.players[0].inv = 9999;
  return s;
}

// Follow the actual captive for the duration of the interaction, even on a moving carriage.
function freeWorker(s: State, worker: Prop) {
  for (let i = 0; i < 18 && worker.hp > 0; i++) {
    Object.assign(s.players[0], { x: worker.x, y: worker.y, vx: 0, vy: 0, plat: 0 });
    step(s, [0]);
  }
  assert.ok(s.rescuedIds.includes(worker.id));
}

test('42 awards the span bonus only for the signal operator rescued before release', () => {
  for (const rescueOperator of [false, true]) {
    const s = railwayRun(42);
    const operator = s.props.find(o => o.k === 'cap' && o.x === 12 * 16 + 8)!;
    const worker = s.props.find(o => o.k === 'cap' && o.y === TRENCH_FLOOR * 16)!;
    freeWorker(s, rescueOperator ? operator : worker);
    assert.equal(s.saved, 1);
    assert.equal(s.route, 0);
    Object.assign(s.players[0], { x: 17 * 16 + 8, y: SURFACE * 16, face: -1, vx: 0, vy: 0 });
    step(s, [0]);
    step(s, [B.TAUNT | B.SPEC]);
    step(s, [0]);
    assert.equal(s.route, 2);
    assert.equal(s.contract, rescueOperator);
    if (!rescueOperator) {
      freeWorker(s, operator);
      assert.equal(s.contract, false, 'too late for the bonus');
    }
  }
});

test('45 counts only train passengers toward the whole-shift bonus and progress label', () => {
  const s = railwayRun(45);
  const passengers = s.props.filter(o => o.k === 'cap' && o.s === 'vip');
  freeWorker(s, s.props.find(o => o.k === 'cap' && o.y === TRENCH_FLOOR * 16)!);
  for (const q of passengers.slice(0, 2)) freeWorker(s, q);
  assert.equal(s.saved, 3);
  assert.equal(s.done, 2);
  assert.equal(s.goalDone, false);
  assert.equal(contractStatus(s), 'BONUS');
  assert.equal(progressLabel(s).trim(), '2/3');
  freeWorker(s, passengers[2]);
  assert.equal(s.saved, 4);
  assert.equal(s.goalDone, true);
  assert.equal(contractStatus(s), 'DONE');
});

test('42 cutting the final crane arm drops the load clear of the brick columns', () => {
  const s = railwayRun(42);
  const load = s.props.find(o => o.k === 'load')!;
  const hook = Math.floor(load.x / 16);
  assert.equal(s.t[11 * s.W + hook], T.GRATE);
  damageTile(s, hook, 11, 99, 'crush', 0);
  for (let i = 0; i < 50 && load.hp > 0; i++) step(s, [0]);
  assert.ok(load.on, 'cutting the arm must release the rope');
  assert.ok(load.y >= SURFACE * 16 - 2, 'the crate must reach the floor');
});
