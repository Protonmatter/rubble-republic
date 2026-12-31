import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arena, set } from './arena.ts';
import { B, packState, unpackState, hashState } from '../src/sim/state.ts';
import { T } from '../src/sim/tiles.ts';
import { step, loadMission, applyCmd, startJob } from '../src/sim/step.ts';
import { stepPlayer } from '../src/sim/players.ts';
import { packInput, readInput } from '../src/net/protocol.ts';

test('bridge chords never request help and short taps still do', () => {
  const s = arena(),
    p = s.players[0];
  p.tool = 2;
  for (const k of [264, 328, 0]) step(s, [k]);
  assert.equal(p.pingT, 0);
  assert.ok(p.toolT);
  step(s, [264]);
  step(s, [0]);
  assert.equal(p.call, 'HELP');
  assert.ok(p.pingT);
});
test('high anchor never spends a reserve across ranks and reserve is independent', () => {
  for (let rank = 1; rank <= 5; rank++) {
    const s = arena(),
      p = s.players[0];
    p.spec = 3;
    set(s, 9, 22, T.BRICK);
    stepPlayer(s, p, (rank << 10) | B.U | B.TAUNT | B.SPEC);
    assert.equal(p.anchor, 889);
    assert.equal(p.spec, 3);
    p.toolT = 0;
    stepPlayer(s, p, (rank << 10) | B.RESERVE);
    assert.equal(p.spec, rank >= 3 ? 2 : 3);
  }
  assert.equal(readInput(packInput(0, 1, 0, [65535]))?.bits[0], 65535);
});
test('port machines emit their own result instead of a planting event', () => {
  for (const [id, name] of [
    [34, 'SORTER'],
    [35, 'MAIN'],
    [37, 'RELAY'],
  ] as const) {
    const s = arena();
    loadMission(s, id);
    s.props.find((o) => o.k === 'target')!.hp = 0;
    step(s, [0]);
    assert.ok(s.ev.some((e) => e.e === 'get' && String(e.s).includes(name)));
    assert.ok(!s.ev.some((e) => e.e === 'planted'));
  }
});

import { settle, damageTile } from '../src/sim/world.ts';
import { equip } from '../src/sim/tools.ts';
import { drill } from '../src/content/drills.ts';
test('a brace holds the anchored section until released and credits its cutter', () => {
  const s = arena(),
    p = s.players[0];
  for (let y = 19; y < 25; y++) set(s, 10, y, T.WOOD);
  p.anchor = 21 * s.W + 10;
  equip(s, p, B.D);
  assert.equal(s.t[21 * s.W + 10], T.WOOD);
  damageTile(s, 10, 24, 100, 'crush', 0);
  settle(s);
  assert.equal(s.groups.length, 0);
  equip(s, p, B.D);
  step(s, [0]);
  assert.ok(s.groups.length);
  assert.equal(s.groups[0].owner, 0);
});
test('training is resettable, and a broken span leaves a route home', () => {
  const s = arena();
  startJob(s, drill(0));
  assert.equal(s.job?.key, 'practice-tools');
  damageTile(s, 20, 23, 99, 'crush', 0);
  step(s, [0]);
  assert.equal(s.route, 1);
  applyCmd(s, { c: 'retry' });
  assert.equal(s.route, 0);
  assert.equal(s.wipes, 0);
});

import { HEROES } from '../src/content/heroes.ts';
import { setHero } from '../src/sim/players.ts';
import { bookFrom } from '../src/client/progress.ts';
test('every hero has a rank III variation with a single cost and deterministic snapshots', () => {
  for (const h of HEROES) {
    const s = arena(),
      p = s.players[0];
    setHero(p, h.id);
    p.spec = 3;
    step(s, [B.SPEC | B.VARIANT | (3 << 10)]);
    assert.equal(p.spec, 2, h.id);
    assert.ok(
      s.ev.some((e) => e.e === 'variant'),
      h.id,
    );
    assert.equal(hashState(s), hashState(unpackState(packState(s))));
  }
});
test('Seam Saw respects material boundaries, spends ammo and restores the starter', () => {
  const s = arena(),
    p = s.players[0];
  p.gun = 'seam';
  p.ammo = 1;
  for (let x = 8; x < 14; x++) set(s, x, 24, x === 11 ? T.STEEL : T.BRICK);
  stepPlayer(s, p, B.FIRE);
  assert.equal(s.t[969], 0);
  assert.equal(s.t[971], T.STEEL);
  assert.equal(s.t[972], T.BRICK);
  assert.equal(p.gun, '');
});
test('mastery choices migrate only when unlocked', () => {
  const a = bookFrom({ mastery: { mags: 3, ton: 1 }, variations: ['mags', 'ton'] } as any);
  assert.deepEqual(a.variations, ['mags']);
});

import { MISSIONS, unlockedTo } from '../src/content/campaign.ts';
import { readProfile } from '../src/client/profile.ts';
import { remix } from '../src/content/break.ts';
test('the original finale returns home, opening the separate rail chapter', () => {
  const all = Array.from({ length: 40 }, (_, i) => i + 1);
  const s = arena();
  s.cleared = all;
  loadMission(s, 40);
  s.phase = 'won';
  s.pt = 1499;
  step(s, [0]);
  assert.equal(s.cutThen, 0);
  assert.equal(unlockedTo(all), 41);
  assert.equal(MISSIONS.length, 48);
  assert.deepEqual(readProfile({ v: 1, cleared: [...all, 41, 49] }).cleared, [...all, 41]);
  for (let m = 41; m <= 48; m++)
    for (const plus of [true, false]) {
      if (plus) startJob(s, remix(m, 0, true));
      else {
        loadMission(s, 0);
        loadMission(s, m);
      }
      assert.equal(s.mission, m);
      assert.ok(s.need || s.goal === 'escape');
    }
});

import { parseInvite } from '../src/client/recent.ts';
import { starter } from '../src/content/break.ts';
test('parse copied invitations without accepting credentials or embedded paths', () => {
  assert.deepEqual(parseInvite('Rubble Republic  192.168.0.3:7777  Room abcde'), {
    server: '192.168.0.3:7777',
    code: 'ABCDE',
  });
  for (const bad of ['wss://a:b@foo', 'ws://test/a', 'ws://bad?key=1'])
    assert.equal(parseInvite('Rubble Republic  ' + bad + '  Room ABCDE'), null);
});
test('dispatch supports practice blueprints and protects the original plus gate', () => {
  const s = arena();
  loadMission(s, 0);
  applyCmd(s, { c: 'dispatch', m: 1, diff: 1, heroes: ['mags'], op: 'plus' });
  assert.equal(s.phase, 'hub');
  applyCmd(s, { c: 'dispatch', m: 1, diff: 1, heroes: ['mags'], op: 'studio', grid: starter() });
  assert.equal(s.job?.mode, 'studio');
  assert.equal(s.job?.grid, starter());
});
test('a single vote cannot take a crew off the result page, withdrawing a voter clears the seat', () => {
  const s = arena();
  applyCmd(s, { c: 'join', slot: 1 });
  s.phase = 'won';
  s.pt = 110;
  step(s, [B.JUMP, 0]);
  assert.equal(s.phase, 'won');
  step(s, [0, B.JUMP]);
  assert.notEqual(s.phase, 'won');
});

import { circuit, rehearse, portWeek, aftershocks, evening } from '../src/content/operations.ts';
import { customLevel, blueprint } from '../src/content/break.ts';
import { Studio } from '../src/client/studio.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { award } from '../src/client/progress.ts';
const advanceStage = (s: ReturnType<typeof arena>) => {
  s.phase = 'won';
  s.pt = 110;
  s.players[0].prev = 0;
  step(s, [B.JUMP]);
};
test('circuits keep distinct finishes, preserve accumulated stats and withhold intermediate credits', () => {
  for (const [kind, ids] of [
    ['classic', [6, 11, 16, 21, 26, 30, 31, 32]],
    ['dock', [36, 40]],
    ['republic', [6, 11, 16, 21, 26, 30, 31, 32, 36, 40]],
    ['rail', [44, 48]],
  ] as const) {
    const s = arena(),
      job = circuit(kind);
    startJob(s, job);
    s.wipes = 2;
    for (const id of ids) {
      assert.equal(s.mission, id);
      assert.equal(s.wipes, 2);
      advanceStage(s);
    }
    assert.equal(s.phase, 'hub');
  }
});
test('boss rehearsal starts in phase two and weekly practice keeps the fixed seed and kit', () => {
  const s = arena();
  startJob(s, rehearse(44, 1));
  const foe = s.ents.find((e) => ENEMIES[e.k].boss)!;
  assert.equal(foe.burst, 1);
  assert.ok(foe.hp < foe.max);
  const live = portWeek(Date.UTC(2026, 0, 5)),
    copy = portWeek(Date.UTC(2026, 0, 11), true);
  assert.equal(copy.seed, live.seed);
  assert.equal(copy.hero, live.hero);
  assert.ok(copy.key.startsWith('practice-'));
  assert.ok(live.mission >= 33 && live.mission <= 39);
  assert.notEqual(portWeek(Date.UTC(2026, 0, 12)).key, live.key);
});
test('Aftershocks only requires the marked workers and resets each district', () => {
  const s = arena();
  startJob(s, aftershocks());
  for (const id of [2, 19, 35]) {
    assert.equal(s.mission, id);
    assert.equal(s.goal, 'rescue');
    assert.equal(s.need, s.props.filter((q) => q.s === 'vip').length);
    advanceStage(s);
  }
  assert.equal(s.phase, 'hub');
  assert.deepEqual(s.cleared, []);
});
test('a crew evening rebuilds the arena between rounds and survives a departure', () => {
  const s = arena();
  applyCmd(s, { c: 'join', slot: 1 });
  s.players[1].bot = true;
  startJob(s, evening());
  assert.equal(s.job?.party, 'derby');
  s.players[0].points = 30;
  advanceStage(s);
  assert.equal(s.job?.party, 'relay');
  assert.equal(s.players[0].points, 0);
  applyCmd(s, { c: 'leave', slot: 1 });
  advanceStage(s);
  assert.equal(s.job?.party, 'duo');
  advanceStage(s);
  assert.equal(s.phase, 'hub');
});
test('Workshop slots, recovery, test from here and checked rescue maps stay separate', () => {
  const studio = new Studio(),
    g = starter().replace('T', 'V').replace('C', 'K');
  studio.set(g);
  studio.storeSlot(1, 'Freight');
  studio.duplicate(1, 2);
  assert.equal(customLevel(g).goal, 'rescue');
  assert.ok(customLevel(g).props.some((o) => o.k === 'cp'));
  assert.throws(() => blueprint(JSON.stringify({ v: 1, tiles: g.replace('F', 'T') })));
  const other = studio.testAt(g.length - 6);
  assert.notEqual(other, g);
  assert.equal(studio.grid, g);
  studio.confirm(g);
  assert.ok(studio.verified);
  studio.set(starter());
  assert.equal(studio.verified, false);
  studio.restore();
  assert.equal(studio.grid, g);
  studio.set(starter());
  studio.openSlot(2);
  assert.equal(studio.grid, g);
});

test('only solo NG+ boss respawns receive an extra second to get off the flag', () => {
  for (const [m, plus, pair] of [
    [11, true, false],
    [11, true, true],
    [11, false, false],
    [12, true, false],
  ] as const) {
    const s = arena();
    if (pair) applyCmd(s, { c: 'join', slot: 1 });
    if (plus) startJob(s, remix(m, 0, true));
    else loadMission(s, m);
    const p = s.players[0];
    assert.equal(p.inv, 90);
    p.alive = false;
    p.deadT = 0;
    stepPlayer(s, p, 0);
    assert.equal(p.inv, m === 11 && plus && !pair ? 150 : 90);
    s.wipes = 2;
    p.alive = false;
    stepPlayer(s, p, 0);
    assert.equal(p.inv, m === 11 && plus && !pair ? 210 : 90);
  }
});

test('replay marks never replace old stamps and require a campaign extraction', () => {
  const p = readProfile({ v: 1 });
  const result = {
    mission: 13,
    crew: [{ slot: 0, joined: 0, hero: 'mags', bot: false, kills: 0, rescues: 0, deaths: 0 }],
    operation: '',
    diff: 1,
    tick: 42,
    elapsed: 300,
    contract: true,
    expert: true,
    deaths: 0,
    wipes: 0,
    saved: 0,
    rubble: 0,
    largest: 0,
    assisted: false,
    revives: 0,
  };
  assert.equal(award(p, { ...result, operation: 'practice-boss-2' }, result.crew), false);
  assert.equal(award(p, { ...result, operation: 'rush-rail-v1', mission: 44 }, result.crew), false);
  assert.equal(award(p, result, result.crew), true);
  assert.deepEqual(bookFrom(p.book).expert, [13]);
  assert.equal(Object.keys(p.book.stamps).length, 1);
});
test('shooting a clamp releases the wagon and leaves an open path', () => {
  const s = arena();
  loadMission(s, 46);
  const latch = s.props.find((o) => o.k === 'clamp')!,
    car = s.plats[0];
  step(s, [0]);
  assert.equal(car.vx, 0);
  latch.hp = 0;
  step(s, [0]);
  assert.notEqual(car.vx, 0);
});

import { progressLabel } from '../src/content/contracts.ts';
test('painting contract text never mutates the campaign or a rollback snapshot', () => {
  for (let id = 41; id <= 48; id++) {
    const s = arena();
    loadMission(s, id);
    const before = hashState(s);
    progressLabel(s);
    assert.equal(hashState(s), before);
  }
});

test('a legacy remap has priority over the new order and reserve defaults', () => {
  const { binds } = readProfile({ v: 1, binds: { spec: ['KeyR'], jump: ['KeyQ'] } });
  assert.deepEqual(binds.spec, ['KeyR']);
  assert.deepEqual(binds.jump, ['KeyQ']);
  assert.deepEqual(binds.reserve, []);
  assert.deepEqual(binds.order, []);
});
test('railway retries keep both span solutions without awarding a late rescue', () => {
  for (const route of [1, 2]) {
    const s = arena();
    loadMission(s, 42);
    s.cp = 0;
    s.goalDone = true;
    s.done = 1;
    s.route = route;
    s.saved = 1;
    applyCmd(s, { c: 'retry' });
    assert.equal(s.route, route);
    assert.equal(s.feats & 1024, 0);
    assert.equal(s.t[s.W * 23 + 20], 0);
    assert.equal(s.t[s.W * 23 + 19] === T.PLANK, route === 1);
  }
});
test('a rig checkpoint cannot strand a required switch behind the crew', () => {
  const s = arena();
  loadMission(s, 47);
  const flag = s.props.filter((q) => q.k === 'cp')[1],
    p = s.players[0];
  p.x = flag.x;
  p.y = flag.y;
  step(s, [0]);
  assert.equal(s.cp, -1);
  for (const o of s.props) if (o.k === 'target' && o.x < flag.x) o.hp = 0;
  step(s, [0]);
  assert.equal(s.cp, 1);
});

test('delayed inputs use the current hero loadout on swaps and the next occupant starts with stock', () => {
  const s = arena(),
    p = s.players[0];
  const kits = HEROES.map((h) => (h.id === 'mags' ? 'a' : '1')).join('');
  applyCmd(s, { c: 'outfit', slot: 0, ids: 'mags', kits });
  setHero(p, 'sparks');
  step(s, [B.SPEC | B.VARIANT | (3 << 10)]);
  assert.equal(
    s.ev.some((e) => e.e === 'variant'),
    false,
  );
  setHero(p, 'mags');
  step(s, [0]);
  step(s, [B.SPEC]);
  assert.ok(s.ev.some((e) => e.e === 'variant'));
  loadMission(s, 1);
  assert.equal(unpackState(packState(s)).players[0].kits, kits);
  applyCmd(s, { c: 'leave', slot: 0 });
  applyCmd(s, { c: 'join', slot: 0 });
  assert.ok(!s.players[0].kits);
});

test('short directional orders and belt taps retain the direction through hit freeze', () => {
  for (const button of [B.TAUNT, B.ORDER]) {
    const s = arena();
    s.stop = 2;
    for (const input of [button | B.D, 0, 0, 0]) step(s, [input]);
    assert.equal(s.players[0].call, 'HELP');
  }
});

import { spawnEnemy } from '../src/sim/enemies.ts';
import { explode } from '../src/sim/combat.ts';
import { MOD } from '../src/content/break.ts';
import { newGame } from '../src/sim/step.ts';

test('the Grout Pump always fires at an enemy, and only its belt shot hardens concrete', () => {
  const s = arena(),
    p = s.players[0];
  setHero(p, 'connie');
  p.inv = 999;
  p.face = 1;
  const tx = Math.floor(p.x / 16),
    ty = Math.floor((p.y - 8) / 16);
  set(s, tx + 6, ty, T.CONCRETE);
  const wall = ty * s.W + tx + 6,
    full = s.hp[wall];
  const guard = spawnEnemy(s, 'guard', p.x + 40, p.y, 1);
  guard.stun = 999;
  step(s, [0]);
  for (let i = 0; i < 30 && guard.hp > 0; i++) step(s, [B.FIRE]);
  assert.ok(guard.hp <= 0, 'a guard in front of concrete takes damage');
  assert.equal(s.hp[wall], full);

  // The first belt shot braces the wall. The next one hardens it.
  for (let i = 0; i < 160; i++) step(s, [i % 40 ? 0 : B.TAUNT | B.FIRE]);
  assert.ok(s.props.some((o) => o.k === 'brace'));
  assert.ok(s.hp[wall] > full);
});

test('a training stall uses the same countdown as a door, so nobody moves the crew at once', () => {
  const s = newGame(5);
  for (let i = 0; i < 3; i++) applyCmd(s, { c: 'join', slot: i });
  s.players[1].x = 1006;
  step(s, [0, 0, 0]);
  const input = [0, B.D | B.SKIP, 0];
  for (let i = 0; i < 150; i++) step(s, input);
  assert.equal(s.phase, 'hub');
  assert.ok(s.vote);
  assert.equal(s.ev.filter((e) => e.e === 'vote').length <= 1, true);
  for (let i = 0; i < 40 && s.phase === 'hub'; i++) step(s, [0, 0, 0]);
  assert.equal(s.job?.key, 'practice-clinic');

  // A door chosen during the countdown replaces the drill.
  const other = newGame(5);
  for (let i = 0; i < 2; i++) applyCmd(other, { c: 'join', slot: i });
  other.players[1].x = 1006;
  step(other, [0, 0]);
  step(other, [0, B.D | B.SKIP]);
  step(other, [0, B.D | B.SKIP]);
  const door = other.props.find((o) => o.k === 'portal' && o.n === 1)!;
  Object.assign(other.players[0], { x: door.x, y: door.y });
  step(other, [B.U, 0]);
  step(other, [B.U, 0]);
  assert.equal(other.vote, 1);
  for (let i = 0; i < 200 && other.phase === 'hub'; i++) step(other, [0, 0]);
  assert.equal(other.job, null);
  // Mission 1 opens with its story scene.
  assert.equal(other.phase, 'cut');
  assert.equal(other.cutThen, 1);
});

test('blasts reach the enlarged body of a giant, and bosses keep their size', () => {
  const hit = (kind: string, flags: number, dx: number, dy: number) => {
    const s = arena();
    s.job = remix(1, flags);
    s.ents = [];
    const e = spawnEnemy(s, kind, 400, 200, 1),
      before = e.hp;
    explode(s, 400 + dx, 200 - dy, 40, 16, 0);
    return e.hp < before;
  };
  const d = ENEMIES.guard;
  // Just outside the reach of the normal body, and just inside the giant one.
  assert.equal(hit('guard', 0, 0, d.h + 46), false);
  assert.equal(hit('guard', MOD.giant, 0, d.h + 46), true);
  assert.equal(hit('guard', 0, d.w / 2 + 45, 4), false);
  assert.equal(hit('guard', MOD.giant, d.w / 2 + 45, 4), true);
  const b = ENEMIES.turnstile;
  assert.equal(hit('turnstile', MOD.giant, 0, b.h + 46), false);
});

test('every bonus counter is separated from its title', () => {
  for (let m = 1; m <= 48; m++) {
    const s = newGame(5);
    loadMission(s, m);
    s.contract = false;
    const label = progressLabel(s);
    assert.ok(!label || label.startsWith(' '), 'site ' + m + ' shows "' + label + '"');
  }
});

import { bossPhase } from '../src/sim/bosses.ts';
import type { State } from '../src/sim/state.ts';

test('a solo NG+ wipe keeps every boss phase and a finished fight', () => {
  const boss = (s: State) => s.ents.find((e) => ENEMIES[e.k].boss);
  const phase = (s: State) => bossPhase(boss(s)!, ENEMIES[boss(s)!.k]);
  const start = (site: number, plus = true, crew = 1, diff = 1) => {
    const s = newGame(7, { diff, lock: false, lives: 3 });
    for (let i = 0; i < crew; i++) applyCmd(s, { c: 'join', slot: i });
    startJob(s, remix(site, 0, plus));
    return s;
  };
  const retry = (s: State) => applyCmd(s, { c: 'retry' });
  for (const site of [6, 11, 16, 21, 26, 31, 32, 36, 40, 44, 48]) {
    const last = ENEMIES[boss(start(site))!.k].attacks!.length - 1;
    for (let ph = 0; ph <= last; ph++) {
      const s = start(site),
        b = boss(s)!;
      // Just inside the phase, so the refill to its start is visible.
      b.hp = (b.max * (last + 1 - ph)) / (last + 1) - 5;
      retry(s);
      assert.equal(phase(s), ph, 'site ' + site);
      assert.ok(boss(s)!.hp >= Math.floor((b.max * (last + 1 - ph)) / (last + 1)));
      assert.equal(boss(s)!.burst, ph);
    }
    const weaken = (s: State) => {
      boss(s)!.hp = 5;
      retry(s);
      return phase(s);
    };
    assert.equal(weaken(start(site)), last);
    assert.equal(weaken(start(site, false)), 0, 'an ordinary remix starts over');
    assert.equal(weaken(start(site, true, 2)), 0, 'a pair starts over');
    assert.equal(weaken(start(site, true, 1, 2)), 0, 'the hardest setting starts over');
  }
  // Site 30 has two bosses. A beaten one stays beaten, and the other keeps its own phase.
  const both = (s: State) => s.ents.filter((e) => ENEMIES[e.k].boss);
  const duo = start(30),
    [one, two] = both(duo);
  one.hp = 0;
  two.hp = 5;
  retry(duo);
  assert.deepEqual(
    both(duo).map((e) => [e.k, e.burst]),
    [[two.k, 1]],
  );
  assert.ok(!duo.goalDone);
  const crew = start(30, true, 2);
  both(crew)[0].hp = 0;
  retry(crew);
  assert.equal(both(crew).length, 2);

  // Site 16 has no checkpoint. A wipe on the way to the ship must not bring the Auditor back.
  const finish = (crew: number) => {
    const s = start(16, true, crew);
    boss(s)!.hp = 0;
    for (let i = 0; i < 5 && !s.goalDone; i++) step(s, [0, 0]);
    assert.ok(s.goalDone);
    assert.equal(s.cp, -1);
    retry(s);
    return s;
  };
  const won = finish(1);
  assert.ok(won.goalDone && !boss(won));
  assert.equal(won.props.filter((o) => o.k === 'ship').length, 1);
  assert.equal(won.wipes, 1);
  assert.equal(hashState(unpackState(packState(won))), hashState(won));
  const pair = finish(2);
  assert.ok(!pair.goalDone && boss(pair));
});
