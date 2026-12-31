import test from 'node:test';
import assert from 'node:assert/strict';
import { party, remix, MOD } from '../src/content/break.ts';
import { applyCmd, newGame, startJob } from '../src/sim/step.ts';
import { B, packState, unpackState } from '../src/sim/state.ts';
import { concrete } from '../src/sim/tools.ts';
import { T } from '../src/sim/tiles.ts';
import { damageTile } from '../src/sim/world.ts';
import { stepEvent, standings } from '../src/sim/party.ts';
import { spawnEnemy } from '../src/sim/enemies.ts';
import { stepPlayer } from '../src/sim/players.ts';
import { arena } from './arena.ts';

function event(id: 'derby' | 'relay') {
  const s = newGame(37);
  for (const slot of [0, 1, 2]) applyCmd(s, { c: 'join', slot });
  startJob(s, party(id));
  return s;
}
test('Derby awards the arena blocks but never walls, grates or bridges built by either player', () => {
  const s = event('derby');
  const p = s.players[0];
  p.x = 5 * 16 + 8;
  p.y = 20 * 16;
  p.face = 1;
  for (let cycle = 0; cycle < 3; cycle++) {
    concrete(s, p, false);
    concrete(s, p, true);
    for (const k of [T.CONCRETE, T.GRATE, T.PLANK]) assert.ok(s.t.includes(k));
    for (let y = 17; y <= 20; y++) for (let x = 6; x < 11; x++) damageTile(s, x, y, 99, 'crush', cycle % 2);
  }
  assert.deepEqual(
    s.players.map((q) => q.points),
    [0, 0, 0, 0],
  );
  for (const k of [T.WOOD, T.BRICK, T.TNT]) {
    const i = s.t.indexOf(k);
    assert.ok(i >= 0);
    assert.ok(damageTile(s, i % s.W, Math.floor(i / s.W), 99, 'crush', 1));
  }
  assert.equal(s.players[1].points, 3);
});
const flag = (x: number) => x * 16 + 8;
test('Relay keeps the current baton on a roster change and cannot skip the return leg', () => {
  const s = event('relay');
  s.done = 1;
  s.players[1].x = flag(57);
  stepEvent(s);
  s.players[1].x = flag(40);
  s.players[2].x = flag(57);
  applyCmd(s, { c: 'leave', slot: 0 });
  const resumed = unpackState(packState(s));
  for (const q of [s, resumed]) {
    stepEvent(q);
    assert.deepEqual(
      q.players.filter((p) => p.baton).map((p) => p.slot),
      [1],
    );
    assert.match(standings(q), /P2 RUN LEFT/);
    q.players[2].x = flag(8);
    stepEvent(q);
    assert.equal(q.done, 1);
    q.players[1].x = flag(8);
    stepEvent(q);
    assert.equal(q.done, 2);
    assert.ok(!q.players.some((p) => p.baton));
    stepEvent(q);
    assert.equal(q.done, 2);
  }
});
test('Relay drops an unavailable carrier and a replacement must collect at the source', () => {
  for (const left of [false, true]) {
    const s = event('relay');
    s.players[0].x = flag(8);
    stepEvent(s);
    if (left) applyCmd(s, { c: 'leave', slot: 0 });
    else Object.assign(s.players[0], { alive: false, lives: 0 });
    s.players[1].x = flag(57);
    stepEvent(s);
    assert.ok(!s.players.some((p) => p.baton));
    s.players[1].x = flag(8);
    stepEvent(s);
    assert.ok(s.players[1].baton);
    applyCmd(s, { c: 'join', slot: 0 });
    s.players[0].x = flag(57);
    s.players[1].x = flag(57);
    stepEvent(s);
    assert.equal(s.done, 1);
    assert.equal(s.players[1].points, 1);
    assert.equal(s.players[0].points, 0);
  }
});
test('Giants melee tracks the enlarged body horizontally and vertically, with normal range outside the modifier', () => {
  for (const [dx, dy, keys] of [
    [31, 0, 0],
    [18, 0, B.U],
    [0, 35, B.D],
  ]) {
    for (const giant of [false, true]) {
      const s = arena(),
        p = s.players[0];
      s.job = remix(1, giant ? MOD.giant : 0);
      const e = spawnEnemy(s, 'scrapper', p.x + dx, p.y + dy, -1);
      const hp = e.hp;
      stepPlayer(s, p, B.MELEE | keys);
      for (let i = 0; i < 3; i++) stepPlayer(s, p, 0);
      assert.equal(e.hp < hp, giant, 'offset ' + dx + ',' + dy + ' giant ' + giant);
    }
  }
});
