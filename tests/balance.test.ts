import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Keep the Normal difficulty cases that timed out in the full campaign report.
// Without --report the real runner fails if none of the four attempts finishes.
for (const [mission, players] of [[21, 1], [28, 1], [30, 2], [32, 1]]) {
  test(`Normal mission ${mission} is finishable with ${players === 1 ? 'one player' : 'two players'} and three reserves`, () => {
    const result = spawnSync(process.execPath, [
      'tools/bot-run.ts', String(mission), `--players=${players}`, '--lives=3', '--max=300', '--tries=4',
    ], { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
}
