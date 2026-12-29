import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, loadMission, step, applyCmd } from '../src/sim/step.ts';
import { hashState, packState, unpackState, type State } from '../src/sim/state.ts';
import { Rollback } from '../src/net/rollback.ts';
import { stepProps } from '../src/sim/props.ts';
import { solidPx } from '../src/sim/world.ts';
import { pw } from '../src/sim/combat.ts';
import { ENEMIES } from '../src/content/enemies.ts';

function start(m: number, iron = false) {
  const s = newGame(343, { diff: iron ? 2 : 1, lock: true, lives: iron ? 1 : 3 });
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, m);
  return s;
}
function visit(s: State, kind: string, index = 0) {
  const o = s.props.filter((q) => q.k === kind)[index];
  Object.assign(s.players[0], { x: o.x, y: o.y, ground: true });
  stepProps(s);
}
for (const flag of [0, 1, 2])
  for (const wipe of [false, true])
    test('escape survives ' + (wipe ? 'wipe' : 'retry') + ' at flag ' + flag, () => {
      const s = start(32);
      s.ents = s.ents.filter((e) => !ENEMIES[e.k].boss);
      s.bossOn = true;
      step(s, [0]);
      visit(s, 'cp', flag);
      assert.equal(s.cp, flag);
      assert.equal(s.goalDone, true);
      if (wipe) {
        Object.assign(s.players[0], { alive: false, lives: 0 });
        for (let i = 0; i < 131; i++) step(s, [0]);
      } else applyCmd(s, { c: 'retry' });
      assert.equal(s.phase, 'play');
      assert.equal(s.goalDone, true);
      assert.equal(
        s.ents.some((e) => ENEMIES[e.k].boss),
        false,
      );
      assert.equal(s.props.filter((o) => o.k === 'ship').length, 1);
      assert.equal(s.chK, 'lava');
      assert.ok(s.chP > s.cpy + 100);
      const join = unpackState(packState(s));
      for (const state of [s, join]) step(state, [0, 0], [{ c: 'join', slot: 1 }]);
      assert.equal(hashState(s), hashState(join));
    });
test('a retry before the fight still has the boss', () => {
  const s = start(32);
  applyCmd(s, { c: 'retry' });
  assert.ok(s.ents.some((e) => e.k === 'monolith'));
});
for (const id of [11, 21, 26, 30, 32]) {
  test(`mission ${id} has an approach flag that restarts the full fight on solid ground`, () => {
    const s = start(id);
    const bosses = s.ents.filter((e) => ENEMIES[e.k].boss);
    const flag = s.props.find((o) => o.k === 'cp' && o.y === s.sy);
    assert.ok(flag && flag.x > s.sx && flag.x < bosses[0].x);
    visit(s, 'cp');
    assert.equal(s.cp, 0);
    for (let slot = 1; slot < 4; slot++) applyCmd(s, { c: 'join', slot });
    bosses[0].hp = 1;
    applyCmd(s, { c: 'retry' });
    for (const p of s.players) {
      for (const edge of [-1, 1]) {
        assert.ok(!solidPx(s, p.x + edge * (pw(p) / 2 - 0.01), p.y - 8), `slot ${p.slot} inside terrain`);
      }
    }
    step(s, [0]);
    assert.equal(s.players[0].x, flag.x + s.mods.wind * 0.012); // Wind acts once before landing.
    assert.ok(s.players[0].ground);
    assert.equal(s.ents.filter((e) => ENEMIES[e.k].boss && e.hp === e.max).length, bosses.length);
    assert.ok(!start(id, true).props.some((o) => o.k === 'cp'));
  });
}
test('destroyed depots and open gates stay completed on flag retry', () => {
  const s = start(4);
  visit(s, 'cp');
  s.props.find((o) => o.k === 'target')!.hp = 0;
  stepProps(s);
  applyCmd(s, { c: 'retry' });
  assert.equal(s.done, 1);
  assert.equal(s.props.filter((o) => o.k === 'target').length, 3);
  const k = start(27);
  visit(k, 'cp');
  visit(k, 'key');
  applyCmd(k, { c: 'retry' });
  assert.equal(k.done, 1);
  assert.ok(!k.props.some((o) => ['key', 'gate'].includes(o.k) && o.n === 1));
  assert.equal(k.t[40 * k.W + 54], 0);
});
test('Ironhard legacy saves have no reserve, flag or extra rescue life', () => {
  const s = start(1, true);
  assert.ok(!s.props.some((o) => o.k === 'cp'));
  assert.equal(s.cp, -1);
  assert.equal(s.players[0].lives, 0);
  visit(s, 'cap');
  for (let i = 0; i < 18; i++) stepProps(s);
  assert.equal(s.players[0].lives, 0);
  applyCmd(s, { c: 'join', slot: 1 });
  assert.equal(s.players[1].lives, 0);
});
test('confirmed replay includes participants without importing other host clears', () => {
  const s = start(5);
  s.cleared = [1, 2, 5, 9];
  applyCmd(s, { c: 'join', slot: 1 });
  for (const p of s.players.slice(0, 2)) {
    p.x = s.ex;
    p.y = s.ey;
  }
  const rb = new Rollback(s);
  rb.put(0, 1, 0);
  assert.ok(!rb.tick().some((e) => e.e === 'won'));
  assert.equal(rb.s.phase, 'won');
  assert.ok(!rb.confirmedState().result);
  rb.put(1, 1, 0);
  assert.equal(rb.repair().filter((e) => e.e === 'won').length, 1);
  assert.deepEqual(rb.repair(), []);
  assert.equal(rb.confirmedState().result?.mission, 5);
  assert.deepEqual(
    rb.confirmedState().result?.crew.map((p) => p.slot),
    [0, 1],
  );
  applyCmd(rb.s, { c: 'join', slot: 2 });
  assert.equal(rb.s.result?.crew.length, 2);
});
test('late movement cancels a speculative extraction', () => {
  const s = start(5);
  s.players[0].x = s.ex - 25.9;
  s.players[0].y = s.ey;
  const rb = new Rollback(s);
  assert.ok(!rb.tick().some((e) => e.e === 'won'));
  assert.equal(rb.s.phase, 'won');
  rb.put(0, 1, 1);
  assert.ok(!rb.repair().some((e) => e.e === 'won'));
  assert.equal(rb.s.phase, 'play');
  assert.ok(!rb.confirmedState().result);
});

import { spawnEnemy } from '../src/sim/enemies.ts';
import { B } from '../src/sim/state.ts';
import { contractStatus } from '../src/content/contracts.ts';

test('a late held input replaces a predicted melee swing with a grab', () => {
  const s = start(1),
    p = s.players[0];
  const e = spawnEnemy(s, 'temp', p.x + 12, p.y);
  e.stun = 60;
  p.face = 1;
  p.prev = 0;
  const rb = new Rollback(s);
  for (let t = 1; t <= 9; t++) {
    rb.put(0, t, B.MELEE);
    rb.tick();
  }
  rb.tick();
  assert.equal(rb.s.players[0].hold, 0);
  rb.put(0, 10, B.MELEE);
  rb.repair();
  assert.equal(rb.s.players[0].hold, e.id);
  assert.equal(rb.confirmedState().players[0].hold, e.id);
});
for (const m of [7, 32])
  test('late movement withdraws a predicted flag on mission ' + m, () => {
    const s = start(m),
      p = s.players[0];
    if (m === 32) {
      s.ents = s.ents.filter((e) => !ENEMIES[e.k].boss);
      s.bossOn = true;
      step(s, [0]);
    }
    const flag = s.props.find((o) => o.k === 'cp')!;
    Object.assign(p, { x: flag.x - 15.9, y: flag.y, ground: true, vx: 0, vy: 0 });
    const rb = new Rollback(s),
      at = s.tick + 1;
    rb.tick();
    assert.equal(rb.s.cp, 0);
    rb.put(0, at, B.L);
    rb.repair();
    assert.equal(rb.s.cp, -1);
    assert.equal(rb.confirmedState().cp, -1);
    if (m === 32) {
      assert.ok(rb.s.goalDone);
      assert.equal(rb.s.chK, 'lava');
    } else assert.equal(contractStatus(rb.s), 'ON TRACK');
  });
test('a late retry cancels the predicted clean bonus', () => {
  const rb = new Rollback(start(7));
  rb.tick();
  assert.equal(contractStatus(rb.s), 'ON TRACK');
  rb.command(1, { c: 'retry' });
  rb.put(0, 1, 0);
  rb.repair();
  assert.equal(contractStatus(rb.confirmedState()), 'MISSED');
  assert.equal(rb.confirmedState().result, null);
});

import { presentedState } from '../src/client/progress.ts';
test('a pending win cannot show a medal or mobile success until its result is final', () => {
  const s = start(5);
  s.players[0].x = s.ex - 25.9;
  s.players[0].y = s.ey;
  const rb = new Rollback(s);
  rb.tick();
  assert.equal(rb.s.phase, 'won');
  assert.equal(presentedState(rb.s, rb.confirmedState()), undefined);
  rb.put(0, 1, 0);
  rb.repair();
  const stable = rb.confirmedState();
  assert.equal(presentedState(rb.s, stable), stable);
  const different = unpackState(packState(stable));
  different.result!.tick++;
  assert.equal(presentedState(rb.s, different), undefined);
});

import { NetSession, localParticipants } from '../src/net/session.ts';
import { award, bookFrom } from '../src/client/progress.ts';
test('a recycled guest seat cannot collect a previous player’s confirmed win', () => {
  const won = start(5);
  applyCmd(won, { c: 'join', slot: 1 });
  won.goalDone = true;
  won.outT = 1;
  won.contract = true;
  for (const p of won.players) if (p.on) p.out = true;
  step(won, [0, 0]);
  assert.ok(won.result);
  const guest = new NetSession({ send() {}, close() {} }, newGame(9));
  const receive = (m: unknown) => guest.receive(JSON.stringify(m));
  receive({ t: 'joined', code: 'AAAAA', slot: 1, host: 0, names: [], fresh: false });
  receive({ t: 'snap', state: packState(won), cmds: [[4, { c: 'leave', slot: 1 }]], log: [] });
  receive({ t: 'cmd', tick: 27, cmd: { c: 'join', slot: 1 } });
  const profile = { book: bookFrom(null), cleared: [] };
  assert.equal(award(profile, won.result, localParticipants(guest, won)), false);
  assert.deepEqual(profile.cleared, []);
  assert.deepEqual(profile.book.stamps, {});
  const after = unpackState(packState(won));
  after.tick = 27;
  applyCmd(after, { c: 'join', slot: 1 });
  assert.deepEqual(
    localParticipants(guest, after).map((p) => p.joined),
    [27],
  );
  assert.equal(award(profile, won.result, localParticipants(guest, after)), false);
});

import { LocalSession } from '../src/net/session.ts';
test('one local AI seat flags an assisted result and earns no personal mastery', () => {
  const local = new LocalSession(newGame(7));
  local.join('mags', 0);
  local.join('ton', 0, true);
  const s = local.rb.s;
  loadMission(s, 5);
  s.outT = 1;
  s.goalDone = true;
  for (const p of s.players) if (p.on) p.out = true;
  local.update([0]);
  assert.ok(s.result?.assisted);
  const profile = { book: bookFrom(null), cleared: [] };
  assert.ok(award(profile, s.result, localParticipants(local, s)));
  assert.deepEqual(profile.book.mastery, { mags: 1 });
  assert.ok(profile.book.runs['5/1/1']);
});

for (const [id, kind, offset, cue] of [[7, 'cp', 15.9, 'cp'], [1, 'cap', 13.9, 'rescue']] as const) {
  test('a predicted ' + cue + ' is silent until confirmed and cancelled on late movement', () => {
    for (const move of [B.L, 0]) {
      const s = start(id), o = s.props.find(p => p.k === kind)!;
      if (kind === 'cap') o.t = 16;
      Object.assign(s.players[0], { x: o.x - offset, y: o.y, ground: true, vx: 0, vy: 0 });
      const rb = new Rollback(s), at = s.tick + 1;
      const shown = rb.tick();
      assert.equal(kind === 'cp' ? rb.s.cp : rb.s.saved, kind === 'cp' ? 0 : 1);
      assert.ok(!shown.some(e => e.e === cue));
      rb.put(0, at, move);
      const events = [...rb.repair(), ...rb.tick(true)].filter(e => e.e === cue);
      assert.equal(events.length, move ? 0 : 1);
      const stable = rb.confirmedState();
      assert.equal(stable.cp, !move && kind === 'cp' ? 0 : -1);
      assert.equal(stable.saved, !move && kind === 'cap' ? 1 : 0);
      assert.equal(stable.players[0].lives, 3 + stable.saved);
    }
  });
}
