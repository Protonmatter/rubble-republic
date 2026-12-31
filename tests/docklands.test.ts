import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, heroesFor, unlockedTo } from '../src/content/campaign.ts';
import { newGame, applyCmd, loadMission } from '../src/sim/step.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { readProfile } from '../src/client/profile.ts';
import { RUSH } from '../src/content/operations.ts';
test('old saves open the docks, new saves survive migration and rush keeps its finale', () => {
  const all = Array.from({ length: 40 }, (_, i) => i + 1);
  assert.equal(unlockedTo(all.slice(0, 32)), 33);
  assert.equal(unlockedTo(all), 41);
  assert.equal(RUSH.at(-1), 32);
  assert.equal(heroesFor(all).length, 18);
  assert.deepEqual(readProfile({ v: 1, cleared: [...all, 41] }).cleared, [...all, 41]);
});
test('dock sites are reachable from hub with distinct foes and bosses', () => {
  const s = newGame(
    42,
    undefined,
    MISSIONS.map((m) => m.id),
  );
  assert.equal(s.props.filter((o) => o.k === 'portal').length, 48);
  const mob = new Set<string>();
  for (let i = 33; i <= 40; i++) {
    applyCmd(s, { c: 'go', m: i });
    if (s.phase === 'cut') {
      assert.equal(s.cutThen, i);
      loadMission(s, i);
    }
    assert.equal(s.mission, i);
    for (const e of s.ents) if (!ENEMIES[e.k].boss) mob.add(e.k);
    if (i % 4 === 0) assert.ok(s.ents.some((e) => ENEMIES[e.k].boss));
    applyCmd(s, { c: 'go', m: 0 });
  }
  assert.ok(mob.size >= 8);
});

import { step, startJob } from '../src/sim/step.ts';
import { remix, MOD } from '../src/content/break.ts';
import { B } from '../src/sim/state.ts';
test('jumping at the quay or in a lava remix cannot collect distant flags', () => {
  for (const id of [35, 39]) {
    const s = newGame(109);
    applyCmd(s, { c: 'join', slot: 0 });
    if (id === 35) loadMission(s, id);
    else startJob(s, remix(id, MOD.lava));
    step(s, [0]);
    step(s, [B.JUMP]);
    step(s, [B.JUMP]);
    assert.equal(s.cp, -1, 'distant checkpoint ' + id);
  }
});

test('defeating a boss from outside the camera trigger still opens extraction', () => {
  const s = newGame(44);
  applyCmd(s, { c: 'join', slot: 0 });
  loadMission(s, 36);
  const boss = s.ents.find((e) => e.k === 'harbor')!;
  assert.ok(boss.x - s.players[0].x > 250);
  boss.hp = 0;
  step(s, [0]);
  assert.equal(s.goalDone, true);
  assert.ok(s.props.some((o) => o.k === 'ship'));
});
