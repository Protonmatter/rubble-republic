import test from 'node:test';
import assert from 'node:assert/strict';
import { B, cloneState, hashState } from '../src/sim/state.ts';
import { newGame, applyCmd, loadMission, startJob, step } from '../src/sim/step.ts';
import { levelFor, operation } from '../src/content/operations.ts';
import { workshop, blueprint, starter, W, H, party, remix, MOD, PARTIES } from '../src/content/break.ts';
import { damageTile } from '../src/sim/world.ts';
import { T } from '../src/sim/tiles.ts';
import { bookFrom, achievements } from '../src/client/progress.ts';

test('workshop validates size, unique spawn, exit, actor caps and solid footing before load', () => {
  const g = starter();
  assert.equal(g.length, W * H);
  assert.equal(blueprint(JSON.stringify({ v: 1, tiles: g })), g);
  for (const tiles of [
    g + '0',
    g.replace('S', '0'),
    g.replace('X', 'S'),
    'F'.repeat(W * H),
    g.replace('0', '?'),
    g.replace('S', 'G'),
  ])
    assert.throws(() => blueprint(JSON.stringify({ v: 1, tiles })));
  assert.throws(() => blueprint(JSON.stringify({ v: 2, tiles: g })));
  const b = levelFor(9, workshop(g));
  assert.equal(b.goal, 'targets');
  assert.equal(b.need, 1);
  assert.equal(operation('yard', 0, '2'.repeat(98)).grid.length, 98);
});
test('stacked modifiers and plus do not leak into campaign or weekly rules', () => {
  const s = newGame(4);
  applyCmd(s, { c: 'join', slot: 0 });
  const rules = s.rules;
  const weekly = operation('weekly', 0);
  startJob(s, remix(1, MOD.one | MOD.lava | MOD.dark | MOD.low | MOD.wind, true));
  assert.equal(s.mods.dark, true);
  assert.equal(s.chK, 'lava');
  assert.ok(s.mods.grav < 1);
  const i = s.t.findIndex((k) => k === T.ROCK);
  assert.ok(i >= 0);
  damageTile(s, i % s.W, Math.floor(i / s.W), 1, 'bullet', 0);
  assert.equal(s.t[i], 0);
  applyCmd(s, { c: 'go', m: 0 });
  assert.deepEqual(s.rules, rules);
  assert.deepEqual(s.cleared, []);
  assert.deepEqual(weekly, operation('weekly', 0));
  assert.equal(s.job, null);
});
test('new game plus remixes enemies and can continue to the next site', () => {
  const s = newGame(9);
  applyCmd(s, { c: 'join', slot: 0 });
  startJob(s, remix(1, 0, true));
  assert.ok(s.ents.some((e) => e.k === 'surveyor'));
  s.phase = 'won';
  s.pt = 105;
  s.players[0].prev = 0;
  step(s, [B.JUMP]);
  assert.equal(s.mission, 2);
  assert.equal(s.job?.key, 'plus-2-0');
  assert.deepEqual(s.cleared, []);
});

function escortTicks(mission: number, mode: 'campaign' | 'remix' | 'plus', flags = 0) {
  const s = newGame(37);
  applyCmd(s, { c: 'join', slot: 0 });
  if (mode === 'campaign') loadMission(s, mission);
  else startJob(s, remix(mission, flags, mode === 'plus'));
  // Keep the fight active across several waves without changing the boss AI.
  s.bossOn = true;
  s.players[0].inv = 2000;
  const arrivals: number[] = [];
  for (let i = 0; i < 1350; i++) {
    const timer = s.timer, firstNewId = s.nid;
    step(s, [0]);
    for (const e of s.ents) if (e.id >= firstNewId && e.k === 'skimmer') arrivals.push(timer);
  }
  assert.ok(s.timer > 1260);
  return arrivals;
}

test('NG+ Auditor keeps the first escort and skips every other reinforcement wave', () => {
  assert.deepEqual(escortTicks(16, 'plus'), [220, 740, 1260]);
  assert.deepEqual(escortTicks(16, 'plus', MOD.giant), [220, 740, 1260]);
});
test('campaign and ordinary remix Auditor fights stay free of NG+ escorts', () => {
  assert.deepEqual(escortTicks(16, 'campaign'), []);
  assert.deepEqual(escortTicks(16, 'remix'), []);
});
test('NG+ bosses on either side of the Auditor keep their full reinforcement schedule', () => {
  for (const mission of [11, 21]) {
    assert.deepEqual(escortTicks(mission, 'plus'), [220, 480, 740, 1000, 1260]);
  }
});

test('five party events are deterministic in two-seat play with independent keys', () => {
  const keys = new Set<string>();
  for (const id of PARTIES) {
    const s = newGame(7);
    for (const slot of [0, 1]) applyCmd(s, { c: 'join', slot });
    startJob(s, party(id));
    keys.add(s.job!.key);
    const b = cloneState(s);
    for (const q of [s, b]) for (let j = 0; j < 185; j++) step(q, [B.R | B.FIRE, B.JUMP]);
    assert.equal(hashState(s), hashState(b));
  }
  assert.equal(keys.size, 5);
});
test('achievements derive from actual records', () => {
  const book = bookFrom(null);
  assert.equal(achievements(book).filter((q) => q.earned).length, 0);
  book.mastery.mags = 10;
  assert.ok(achievements(book).some((q) => q.earned));
});

import { award, recordKey } from '../src/client/progress.ts';
test('relay runners cannot camp opposite flags and finish without carrying the baton', () => {
  const s = newGame(32);
  for (const slot of [0, 1]) applyCmd(s, { c: 'join', slot });
  startJob(s, party('relay'));
  const move = (seat: number, x: number) => {
    s.players[seat].x = x * 16 + 8;
    step(s, [0, 0]);
  };
  s.players[1].x = 8 * 16 + 8;
  for (let k = 0; k < 5; k++) move(0, 57);
  assert.equal(s.done, 0);
  move(0, 8);
  move(0, 57);
  assert.equal(s.done, 1);
  for (let k = 0; k < 5; k++) move(1, 8);
  assert.equal(s.done, 1);
  move(1, 57);
  move(1, 8);
  assert.equal(s.done, 2);
});
test('Derby closes after a minute and records only scores earned on this device', () => {
  const s = newGame(14);
  for (const slot of [0, 1]) applyCmd(s, { c: 'join', slot });
  startJob(s, party('derby'));
  s.timer = 3599;
  s.time = 3599;
  s.players[0].points = 7;
  s.players[1].points = 22;
  step(s, [0, 0]);
  step(s, [0, 0]);
  assert.equal(s.phase, 'won');
  assert.ok(s.result);
  const book = bookFrom(null);
  assert.ok(award({ book, cleared: [] }, s.result, [s.players[0]]));
  assert.equal(book.runs[recordKey('party-derby', 1, false)].high, 7);
});
