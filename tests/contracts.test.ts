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
test('a no-retry contract stays conditional until extraction and survives reserve deaths', () => {
  const s = run(7);
  step(s, [0]);
  s.deaths = 1;
  assert.equal(contractStatus(s), 'ON TRACK');
  s.wipes = 1;
  assert.equal(contractStatus(s), 'MISSED');
  s.wipes = 0;
  s.phase = 'won';
  assert.equal(contractStatus(s), 'DONE');
});

import { damageTile, ignite, settle, stepFires } from '../src/sim/world.ts';
import { hitProp, explode, shoot, stepBlasts, stepShots } from '../src/sim/combat.ts';
import { spawnEnemy, stepEnemies } from '../src/sim/enemies.ts';
import { contractFor, evaluateContract } from '../src/content/contracts.ts';
import { packState, unpackState, hashState } from '../src/sim/state.ts';
test('only a player cut ahead of the Paver earns the scaffold bonus', () => {
  for (const [who, position, earned] of [
    [0, 20, true],
    [-1, 20, false],
    [0, 174, false],
  ] as const) {
    const s = run(5);
    s.chP = position * 16;
    for (const x of [173, 177]) damageTile(s, x, 16, 100, 'bullet', who);
    settle(s);
    evaluateContract(s);
    assert.equal(s.contract, earned);
  }
});
test('only released TNT hitting a wave earns the road contract', () => {
  const control = run(10);
  spawnEnemy(control, 'temp', 24 * 16, 32 * 16, 1).wave = true;
  explode(control, 24 * 16, 32 * 16, 60, 12, 0);
  assert.equal(control.contract, false);
  for (const [offset, owner, wave, expected] of [
    [0, 0, true, true],
    [42, 0, true, true],
    [0, -1, true, false],
    [0, 0, false, false],
  ] as const) {
    const s = run(10);
    const load = s.props.find((o) => o.s === 'tnt')!;
    hitProp(s, load, 100, owner);
    const enemy = spawnEnemy(s, 'temp', load.x + offset, 32 * 16, 1);
    enemy.wave = wave;
    for (let i = 0; i < 100; i++) {
      stepProps(s);
      stepBlasts(s);
    }
    assert.ok(enemy.hp <= 0);
    assert.equal(s.contract, expected, 'offset ' + offset);
  }
});
test('the same cable cannot count twice and the team must reach the last bank', () => {
  const s = run(19),
    p = s.players[0];
  applyCmd(s, { c: 'join', slot: 1 });
  const ride = (id: number, slot = 0) => {
    const car = s.plats[id];
    const hero = s.players[slot];
    hero.plat = car.id;
    hero.ground = true;
    hero.x = car.x;
    hero.y = car.y;
    evaluateContract(s);
    car.x += 40;
    hero.x = car.x;
    evaluateContract(s);
    hero.plat = 0;
  };
  ride(0);
  ride(0);
  assert.equal(s.feats, 1);
  const snap = unpackState(packState(s));
  assert.equal(hashState(snap), hashState(s));
  ride(1, 1);
  assert.equal(s.contract, false);
  p.x = 175 * 16;
  p.y = 22 * 16;
  p.ground = true;
  evaluateContract(s);
  assert.ok(s.contract);
  assert.equal(contractFor(19).target, 2);
});
test('revised bonus credit does not inherit a legacy gold medal', () => {
  const s = run(5);
  s.goalDone = true;
  s.players[0].out = true;
  s.outT = 1;
  step(s, [0]);
  const f = s.result!;
  const profile = {
    cleared: [5],
    book: bookFrom({ runs: { '5/1/0': { best: 100, medal: 3, contract: true, rescued: 2 } } }),
  };
  award(profile, f, [{ slot: 0, joined: s.players[0].joined }]);
  assert.equal(profile.book.runs['5/1/0'].medal, 3);
  assert.equal(profile.book.stamps[contractFor(5).id], undefined);
  award(profile, { ...f, contract: true }, [{ slot: 0, joined: s.players[0].joined }]);
  assert.ok(profile.book.stamps[contractFor(5).id]);
});

import { MISSIONS } from '../src/content/campaign.ts';
test('each original region has one revised challenge and Docklands adds eight independent stamps', () => {
  const list = MISSIONS.filter((m) => contractFor(m.id).revised);
  assert.deepEqual(
    list.map((m) => m.region),
    [0, 1, 2, 3, 4, 5, ...Array(8).fill(6), ...Array(8).fill(7)],
  );
  assert.equal(new Set(MISSIONS.map((m) => contractFor(m.id).id)).size, 48);
});
test('only a crew cut ahead of the cart counts for Payload', () => {
  for (const [owner, at, won] of [
    [0, 170, true],
    [0, 205, false],
    [-1, 170, false],
  ] as const) {
    const s = run(13);
    s.props.find((o) => o.k === 'cart')!.x = at * 16;
    for (let x = 201; x <= 203; x++) damageTile(s, x, 25, 100, 'bullet', owner);
    settle(s);
    evaluateContract(s);
    assert.equal(s.contract, won);
  }
});
test('sacs have distinct sites across a flag, snapshot and late join', () => {
  const start = run(24);
  const sacs = (s: ReturnType<typeof run>) => s.props.filter((o) => o.s === 'sac');
  hitProp(start, sacs(start)[0], 100, 0);
  assert.equal(start.feats, 1);
  start.cp = 0;
  applyCmd(start, { c: 'retry' });
  const s = unpackState(packState(start));
  applyCmd(s, { c: 'join', slot: 1 });
  hitProp(s, sacs(s)[0], 100, 1);
  assert.equal(s.contract, false);
  hitProp(s, sacs(s)[1], 100, 1);
  assert.ok(s.contract);
  loadMission(s, 24);
  assert.equal(s.feats, 0);
  assert.equal(s.contract, false);
});
test('last crane requires three broken anchors and crew release', () => {
  for (const [owner, done, earned] of [
    [0, 3, true],
    [0, 2, false],
    [-1, 3, false],
  ] as const) {
    const s = run(29);
    s.done = done;
    hitProp(
      s,
      s.props.find((o) => o.k === 'load')!,
      100,
      owner,
    );
    evaluateContract(s);
    assert.equal(s.contract, earned);
  }
});

test('knocking off a roof or cap alone leaves the main structure standing', () => {
  for (const [id, row, feet] of [
    [5, 10, [173, 177]],
    [13, 15, [201, 202, 203]],
  ] as const) {
    const s = run(id);
    for (const x of feet) damageTile(s, x, row, 100, 'bullet', 0);
    settle(s);
    assert.ok(s.groups.length);
    assert.equal(s.contract, false);
  }
});
test('cutting the actual crane attachment can release a load for the crew', () => {
  for (const [id, x, y] of [
    [10, 24, 20],
    [29, 181, 16],
  ]) {
    for (const owner of [0, -1]) {
      const s = run(id);
      s.done = s.need;
      const load = s.props.find((o) => o.k === 'load')!;
      damageTile(s, x, y, 100, 'bullet', owner);
      stepProps(s);
      assert.ok(load.on);
      assert.equal(id === 10 ? !!load.crewTnt : s.contract, owner === 0);
    }
  }
});

test('M29 credits a crew cut through the crane arm or mast after all three anchors', () => {
  for (const [x, y] of [[181, 16], [180, 16], [175, 25]]) {
    for (const owner of [-1, 0]) {
      const s = run(29);
      for (const o of s.props.filter(o => o.k === 'target')) hitProp(s, o, 100, 0);
      step(s, [0]);
      assert.equal(s.done, 3);
      const load = s.props.find(o => o.k === 'load')!;
      assert.ok(damageTile(s, x, y, 100, 'bullet', owner));
      settle(s);
      for (let i = 0; i < 18; i++) step(s, [0]);
      assert.ok(load.on);
      assert.equal(s.contract, owner === 0, 'cut at ' + [x, y, owner]);
    }
  }
});

test('M10 credits crew-dropped TNT that hits a wave after the arm or mast falls', () => {
  for (const [x, y] of [[24, 20], [25, 20], [34, 31]]) {
    for (const owner of [-1, 0]) {
      const s = run(10), load = s.props.find(o => o.s === 'tnt')!;
      const enemy = spawnEnemy(s, 'temp', load.x, 32 * 16, 1);
      enemy.wave = true;
      assert.ok(damageTile(s, x, y, 100, 'bullet', owner));
      settle(s);
      for (let i = 0; i < 100; i++) {
        stepProps(s);
        stepBlasts(s);
      }
      assert.ok(load.on && enemy.hp <= 0);
      assert.equal(s.contract, owner === 0, 'cut at ' + [x, y, owner]);
    }
  }
});

test('pending cuts survive a snapshot and cannot credit a different crane in the same tick', () => {
  const s = run(10);
  applyCmd(s, { c: 'join', slot: 1 });
  assert.ok(damageTile(s, 25, 20, 100, 'bullet', 1));
  assert.ok(damageTile(s, 95, 20, 100, 'bullet', -1));
  const snap = unpackState(packState(s));
  for (const state of [s, snap]) {
    settle(state);
    stepProps(state);
    const loads = state.props.filter(o => o.s === 'tnt');
    assert.ok(loads.every(o => o.on));
    assert.deepEqual(loads.map(o => !!o.crewTnt), [true, false]);
    assert.equal(loads[0].n, 1, 'the second player cut the arm');
  }
  assert.equal(hashState(s), hashState(snap));
});

const fireAt = (s: ReturnType<typeof run>, k: string, x: number, y: number) =>
  s.shots.push({ id: s.nid++, k, x, y, vx: 5, vy: 0, life: 60, own: 0, mul: 1, hits: 0, last: 0, bn: 0, stuck: false, ang: 0 });

test('burning the scaffold counts for whoever lit it, through spread and a snapshot', () => {
  for (const [owner, chaser, earned] of [
    [0, 20, true],
    [-1, 20, false],
    [0, 174, false],
  ] as const) {
    let s = run(5);
    s.players[0].inv = 1e6;
    s.ents = [];
    for (const y of [14, 15, 16]) for (const x of [173, 177]) ignite(s, x, y, owner);
    for (let i = 0; i < 400 && !s.contract; i++) {
      s.chP = chaser * 16;
      s.chV = 0;
      step(s, [0]);
      if (i === 20) s = unpackState(packState(s));
    }
    assert.ok(s.largest >= 5, 'the scaffold came down');
    assert.equal(s.contract, earned, 'lit by ' + owner + ' with the Paver at ' + chaser);
  }
});
test('spreading fire keeps the player who lit it and a second fire cannot take it over', () => {
  const s = run(5);
  applyCmd(s, { c: 'join', slot: 1 });
  s.fires = [];
  ignite(s, 173, 16, 0);
  ignite(s, 173, 16, 1);
  for (let i = 0; i < 110; i++) stepFires(s);
  assert.ok(s.fires.length > 1, 'it spread');
  assert.ok(s.fires.every((f) => f.by === 0));
});
test('a barrel set off by the crew earns the chimney, and one that goes off alone does not', () => {
  for (const how of ['shot', 'burned', 'chain', 'alone', 'enemy'] as const) {
    const s = run(13);
    s.ents = [];
    s.players[0].inv = 1e6;
    for (let i = 0; i < 3; i++) step(s, [0]);
    const barrel = s.props.find((o) => o.k === 'barrel' && Math.abs(o.x - 199 * 16 - 8) < 24)!;
    assert.ok(barrel, 'the barrel beside the chimney');
    if (how === 'shot') for (const gap of [24, 40]) fireAt(s, 'rivet', barrel.x - gap, barrel.y - 8);
    if (how === 'burned') ignite(s, Math.floor(barrel.x / 16), Math.floor((barrel.y - 8) / 16), 0);
    if (how === 'chain') s.blasts.push({ x: barrel.x - 20, y: barrel.y - 8, r: 30, d: 12, own: 8, by: 0, t: 1 });
    if (how === 'alone') barrel.hp = 0;
    if (how === 'enemy') hitProp(s, barrel, 99, -1);
    for (let i = 0; i < 80; i++) step(s, [0]);
    assert.ok(!s.props.includes(barrel) || barrel.hp <= 0);
    assert.ok(s.largest >= 5, how + ': the chimney fell');
    assert.equal(s.contract, how !== 'alone' && how !== 'enemy', how);
  }
});
test('a barrel still hurts the player who shot it', () => {
  const s = run(13),
    p = s.players[0];
  s.ents = [];
  p.inv = 0;
  const lives = p.lives;
  explode(s, p.x + 10, p.y - 8, 48, 13, 8, false, 0);
  assert.ok(!p.alive || p.lives < lives);
});
test('debris that disturbs a crane first cannot take the credit for a crew cut', () => {
  for (const [id, x, y] of [
    [10, 27, 20],
    [29, 175, 16],
  ] as const) {
    for (const owner of [-1, 0]) {
      const s = run(id);
      s.done = s.need;
      const load = s.props.find((o) => o.k === 'load')!;
      const top = Math.floor((load.y - load.h - load.t - 4) / 16) * s.W + Math.floor(load.x / 16);
      s.dq.push(top); // Rubble touched the crane on the previous tick.
      damageTile(s, x, y, 100, 'bullet', owner);
      settle(s);
      stepProps(s);
      assert.ok(load.on, 'the load came down');
      assert.equal(id === 10 ? !!load.crewTnt : s.contract, owner === 0, 'M' + id + ' cut by ' + owner);
    }
  }
});
test('TNT that falls by itself passes no credit to what it breaks', () => {
  for (const owner of [-1, 0]) {
    const s = run(10),
      load = s.props.find((o) => o.s === 'tnt')!;
    s.ents = [];
    const x = Math.floor(load.x / 16),
      y = Math.floor((load.y - load.h - load.t - 4) / 16);
    damageTile(s, x, y, 100, 'bullet', owner);
    let blast;
    for (let i = 0; i < 100 && !blast; i++) {
      stepProps(s);
      blast = s.blasts.find((b) => b.r === 62);
    }
    assert.ok(blast, 'the crate went off');
    assert.equal(blast.by, owner);
  }
});

for (const [id, mast, weight] of [[29, [175, 25], [173, 17]], [10, [34, 31], [36, 21]]] as const) {
  test('M' + id + ' credits the severed mast, never a counterweight hit in the same tick', () => {
    for (const owner of [-1, 0]) for (const mastFirst of [true, false]) {
      const s = run(id), load = s.props.find(o => o.k === 'load')!;
      s.done = s.need;
      const cut = () => assert.ok(damageTile(s, mast[0], mast[1], 100, 'blast', owner));
      if (mastFirst) cut();
      assert.ok(damageTile(s, weight[0], weight[1], 100, 'bullet', owner === 0 ? -1 : 0));
      if (!mastFirst) cut();
      const copy = unpackState(packState(s));
      for (const state of [s, copy]) {
        settle(state);
        stepProps(state);
        const dropped = state.props.find(o => o.id === load.id)!;
        assert.ok(dropped.on);
        assert.equal(id === 10 ? !!dropped.crewTnt : state.contract, owner === 0);
      }
      assert.equal(hashState(s), hashState(copy));
    }
  });
}

function chimneyBlast(shooter: number, fire?: number, guest?: 'leave' | 'replace') {
  let s = run(13);
  s.ents = [];
  applyCmd(s, { c: 'join', slot: 1 });
  for (let i = 0; i < 39; i++) step(s, [0, 0]);
  const barrel = s.props.find(o => o.k === 'barrel' && Math.abs(o.x - 199 * 16 - 8) < 24)!;
  hitProp(s, barrel, 99, shooter);
  assert.ok(barrel.hp <= 0);
  if (fire !== undefined) ignite(s, Math.floor(barrel.x / 16), Math.floor((barrel.y - 8) / 16), fire);
  step(s, [0, 0]); // Fire checks the barrel on tick 40.
  if (guest) applyCmd(s, { c: 'leave', slot: 1 });
  if (guest === 'replace') applyCmd(s, { c: 'join', slot: 1 });
  s = unpackState(packState(s));
  const blast = s.blasts.find(o => o.r === 48)!;
  assert.equal(!!blast.retired, !!guest);
  for (let i = 0; i < 80; i++) step(s, [0, 0]);
  assert.ok(s.largest >= 5);
  return { by: blast.by, credit: s.contract };
}
for (const [shooter, fire] of [[0, -1], [-1, 0]]) {
  test('M13 fire from ' + fire + ' cannot claim a barrel destroyed by ' + shooter, () => {
    assert.deepEqual(chimneyBlast(shooter, fire), { by: shooter, credit: shooter === 0 });
  });
}
test('M13 pending crew credit survives a guest disconnect with or without a replacement', () => {
  for (const guest of ['leave', 'replace'] as const)
    assert.deepEqual(chimneyBlast(1, undefined, guest), { by: 1, credit: true });
});

test('M10 replacement gets no personal kill from a departing guest’s crane cut', () => {
  for (const leaveBeforeSettle of [true, false]) {
    const s = run(10), load = s.props.find(o => o.s === 'tnt')!;
    const enemy = spawnEnemy(s, 'temp', load.x, 32 * 16, 1);
    enemy.wave = true;
    applyCmd(s, { c: 'join', slot: 1 });
    assert.ok(damageTile(s, 25, 20, 100, 'bullet', 1));
    if (!leaveBeforeSettle) settle(s);
    applyCmd(s, { c: 'leave', slot: 1 });
    applyCmd(s, { c: 'join', slot: 1 });
    if (leaveBeforeSettle) settle(s);
    for (let i = 0; i < 100; i++) {
      stepProps(s);
      stepBlasts(s);
    }
    assert.ok(load.on && enemy.hp <= 0 && s.contract);
    assert.equal(s.players[1].kills, 0);
    assert.equal(s.players[1].score, 0);
  }
});

test('M1 rolling pipes give the original guest kills only while that guest is present', () => {
  for (const replace of [true, false]) {
    const s = run(1);
    applyCmd(s, { c: 'join', slot: 1 });
    hitProp(s, s.props.find(o => o.k === 'roller')!, 100, 1);
    if (replace) {
      applyCmd(s, { c: 'leave', slot: 1 });
      applyCmd(s, { c: 'join', slot: 1 });
    }
    const copy = unpackState(packState(s));
    for (const state of [s, copy]) {
      for (let i = 0; i < 66; i++) stepProps(state);
      const guest = state.players[1];
      assert.equal(guest.kills, replace ? 0 : 3);
      assert.equal(guest.score, replace ? 0 : 15);
    }
    assert.equal(hashState(s), hashState(copy));
  }
});

for (const weapon of ['sticky', 'dynamite']) {
  test('M29 keeps crew credit for ' + weapon + ' in flight when a guest leaves', () => {
    for (const replace of [false, true]) {
      const s = run(29);
      s.done = s.need;
      applyCmd(s, { c: 'join', slot: 1 });
      shoot(s, weapon, 175 * 16 + 8, 13 * 16, 0, 0, 1);
      stepShots(s);
      applyCmd(s, { c: 'leave', slot: 1 });
      if (replace) applyCmd(s, { c: 'join', slot: 1 });
      const copy = unpackState(packState(s));
      for (const state of [s, copy]) {
        const load = state.props.find(o => o.k === 'load')!;
        for (let i = 0; i < 115; i++) {
          stepShots(state);
          settle(state);
          stepProps(state);
        }
        assert.ok(load.on);
        assert.ok(state.contract);
        assert.equal(state.players[1].score, 0);
      }
      assert.equal(hashState(s), hashState(copy));
    }
  });
}

for (const source of ['shot', 'queued blast']) {
  test('a departed guest’s ' + source + ' still follows friendly fire rules without awarding a replacement', () => {
    for (const diff of [1, 2] as const) {
      const s = run(1);
      s.rules.diff = diff;
      s.ents = [];
      applyCmd(s, { c: 'join', slot: 1 });
      const x = 44 * 16, y = 7 * 16;
      if (source === 'shot') {
        shoot(s, 'sticky', x, y, 0, 0, 1);
        s.shots[0].life = 1;
      } else {
        s.blasts.push({ x, y, r: 44, d: 14, own: 1, t: 1 });
      }
      applyCmd(s, { c: 'leave', slot: 1 });
      applyCmd(s, { c: 'join', slot: 1 });
      const guest = s.players[1];
      Object.assign(guest, { x, y: y + 8, inv: 0 });
      const enemy = spawnEnemy(s, 'temp', x, y + 8, 1);
      stepShots(s);
      stepBlasts(s);
      assert.ok(enemy.hp <= 0);
      assert.equal(guest.kills, 0);
      assert.equal(guest.score, 0);
      assert.equal(guest.alive, diff === 1);
    }
  });
}

for (const [id, x, y] of [[10, 34, 32], [29, 175, 26]] as const) {
  test('M' + id + ' credits the tile under the crane foot even with debris already queued', () => {
    for (const owner of [0, -1]) {
      const s = run(id);
      s.done = s.need;
      const load = s.props.find(o => o.k === 'load')!;
      const hook = Math.floor((load.y - load.h - load.t - 4) / 16) * s.W + Math.floor(load.x / 16);
      // The earlier check cannot grant or take away the credit for the support.
      s.dq.push(owner === 0 ? hook : { cell: hook, owner: 0 });
      assert.ok(damageTile(s, x, y, 100, 'melee', owner));
      const copy = unpackState(packState(s));
      for (const state of [s, copy]) {
        settle(state);
        stepProps(state);
        const dropped = state.props.find(o => o.id === load.id)!;
        assert.ok(dropped.on);
        assert.equal(id === 10 ? !!dropped.crewTnt : state.contract, owner === 0);
      }
      assert.equal(hashState(s), hashState(copy));
    }
  });
}

test('a thrown enemy cannot award impact kills to a replacement guest', () => {
  const s = run(1);
  s.ents = [];
  applyCmd(s, { c: 'join', slot: 1 });
  const body = spawnEnemy(s, 'temp', 44 * 16, 7 * 16, 1);
  const target = spawnEnemy(s, 'temp', body.x + 8, body.y, 1);
  Object.assign(body, { toss: 40, by: 1, vx: 4 });
  applyCmd(s, { c: 'leave', slot: 1 });
  applyCmd(s, { c: 'join', slot: 1 });
  stepEnemies(s);
  assert.ok(target.hp <= 0);
  assert.equal(s.players[1].kills, 0);
  assert.equal(s.players[1].score, 0);
});
