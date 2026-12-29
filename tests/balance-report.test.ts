import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../tools/balance-report.ts';
import { spawnSync } from 'node:child_process';

test('count cases, first clears, wipe-free clears and exhausted attempts separately', () => {
  const row = (mission: number, attempt: number, won: boolean, wipes = 0) => ({
    mission,
    attempt,
    won,
    wipes,
    players: 1,
    seed: 11,
  });
  const rows = [row(1, 1, true, 2), row(2, 1, false), row(2, 2, true), row(3, 1, false), row(3, 2, false)];
  assert.deepEqual(summarize(rows, 2), {
    cases: 3,
    first: 1,
    noWipe: 0,
    cleared: 2,
    exhausted: ['3/1/11'],
    incomplete: [],
  });
  assert.deepEqual(summarize(rows.slice(0, -1), 2).incomplete, ['3/1/11']);
  assert.deepEqual(summarize([row(2, 2, true)], 2).incomplete, ['2/1/11']);
});
test('opt-in trace can reproduce a later seed and starting hero', () => {
  const result = spawnSync(
    process.execPath,
    ['tools/bot-run.ts', '11', '--seed=37', '--attempt=2', '--start=mags', '--lives=3', '--max=2', '--jsonl'],
    { encoding: 'utf8' },
  );
  const a = JSON.parse(result.stdout);
  assert.deepEqual([a.seed, a.trialSeed, a.start[0], a.attempt, a.reason], [37, 148, 'mags', 2, 'timeout']);
  assert.ok(a.aliveTicks > 0 && a.goalTick === null);
});
