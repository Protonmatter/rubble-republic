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
test('a shared screen credits every hero once and records one run', () => {
  const s = run(5);
  applyCmd(s, { c: 'join', slot: 1, hero: 'ton' });
  Object.assign(s.players[1], { alive: true, hero: 'ton' });
  for (const p of s.players.slice(0, 2)) Object.assign(p, { x: s.ex, y: s.ey });
  s.players[0].hero = 'mags';
  for (let i = 0; i < 500 && !s.result; i++) step(s, [0, 0]);
  const f = s.result!,
    seats = f.crew.map((p) => ({ slot: p.slot, joined: p.joined })),
    profile = { book: bookFrom(undefined), cleared: [] as number[] };
  assert.equal(f.crew.length, 2);
  assert.equal(award(profile, f, seats), true);
  assert.deepEqual(profile.book.mastery, { [f.crew[0].hero]: 1, [f.crew[1].hero]: 1 });
  assert.equal(Object.keys(profile.book.runs).length, 1);
  assert.deepEqual(profile.cleared, [5]);
  const guest = { book: bookFrom(undefined), cleared: [] as number[] };
  award(guest, f, [seats[1]]);
  assert.deepEqual(guest.book.mastery, { [f.crew[1].hero]: 1 });
});
test('replaying with an experienced host credits only this win and participant', () => {
  const s = run(5);
  s.cleared = [1, 2, 5, 6];
  s.players[0].x = s.ex;
  s.players[0].y = s.ey;
  step(s, [0]);
  const f = s.result!,
    profile = { book: bookFrom(undefined), cleared: [3] };
  assert.equal(award(profile, f, [{ slot: 0, joined: 123 }]), false);
  assert.equal(award(profile, f, [{ slot: 0, joined: 0 }]), true);
  assert.deepEqual(profile.cleared, [3, 5]);
  award(profile, { ...f, elapsed: 900, deaths: 1 }, [{ slot: 0, joined: 0 }]);
  award(profile, { ...f, assisted: true }, [{ slot: 0, joined: 0 }]);
  assert.equal(Object.keys(profile.book.runs).length, 2);
  assert.equal(Object.values(profile.book.runs)[0].best, 1);
  assert.deepEqual(bookFrom(JSON.parse(JSON.stringify(profile.book))), profile.book);
  assert.deepEqual(bookFrom({ runs: { bad: 1 }, mastery: { bogus: 0 } }), bookFrom(null));
});

import { contractStatus } from '../src/content/contracts.ts';
test('a no-retry contract stays conditional until extraction and survives reserve deaths',()=>{
 const s=run(7);step(s,[0]);s.deaths=1;
 assert.equal(contractStatus(s),'ON TRACK');
 s.wipes=1;assert.equal(contractStatus(s),'MISSED');
 s.wipes=0;s.phase='won';assert.equal(contractStatus(s),'DONE');
});
