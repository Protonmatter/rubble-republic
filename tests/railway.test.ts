import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railway } from '../src/content/railway.ts';
import { remix } from '../src/content/break.ts';
import { newGame, startJob, step } from '../src/sim/step.ts';
import { botInput, newBot } from '../src/bot/bot.ts';
import { HEROES } from '../src/content/heroes.ts';
import { MATS, T } from '../src/sim/tiles.ts';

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
