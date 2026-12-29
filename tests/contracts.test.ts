import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyCmd, loadMission, step } from '../src/sim/step.ts';
import { destroyTile } from '../src/sim/world.ts';
import { stepProps } from '../src/sim/props.ts';
import { bookFrom, award } from '../src/client/progress.ts';

function run(m: number) {
  const s = newGame(17);
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, m);
  return s;
}
test('Timber requires a real collapse over the booth', () => {
  const s = run(2);
  destroyTile(s, 16, 29);
  for (let i = 0; i < 30; i++) step(s, [0]);
  assert.equal(s.contract, false);
  destroyTile(s, 20, 29);
  for (let i = 0; i < 30; i++) step(s, [0]);
  assert.ok(s.largest >= 20);
  assert.ok(s.rubble >= 2);
  assert.equal(s.contract, true);
});
test('the low route rescues and revives once, even after a checkpoint retry', () => {
  const s = run(3),
    p = s.players[0];
  applyCmd(s, { c: 'join', slot: 1 });
  Object.assign(s.players[1], { alive: false, lives: 0 });
  for (const k of ['cp', 'detour']) {
    const o = s.props.find((o) => o.s === k || o.k === k)!;
    p.x = o.x;
    p.y = o.y;
    for (let i = 0; i < 24; i++) stepProps(s);
  }
  applyCmd(s, { c: 'retry' });
  assert.equal(s.contract, true);
  assert.equal(s.revives, 1);
  assert.equal(s.saved, 1);
  assert.ok(!s.props.some((o) => o.s === 'detour'));
  assert.equal(s.wipes, 1);
  loadMission(s, 4);
  assert.equal(s.wipes + s.saved + s.revives, 0);
});
test('replaying with an experienced host credits only this win and participant', () => {
  const s = run(5);
  s.cleared = [1, 2, 5, 6];
  s.players[0].x = s.ex;
  s.players[0].y = s.ey;
  step(s, [0]);
  const f = s.result!,
    profile = { book: bookFrom(undefined), cleared: [3] };
  assert.equal(award(profile, f, 0, 123), false);
  assert.equal(award(profile, f, 0, 0), true);
  assert.deepEqual(profile.cleared, [3, 5]);
  award(profile, { ...f, elapsed: 900, deaths: 1 }, 0, 0);
  award(profile, { ...f, assisted: true }, 0, 0);
  assert.equal(Object.keys(profile.book.runs).length, 2);
  assert.equal(Object.values(profile.book.runs)[0].best, 1);
  assert.deepEqual(bookFrom(JSON.parse(JSON.stringify(profile.book))), profile.book);
  assert.deepEqual(bookFrom({ runs: { bad: 1 }, mastery: { bogus: 0 } }), bookFrom(null));
});
