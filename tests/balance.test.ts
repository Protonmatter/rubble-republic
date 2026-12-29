import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Keep the Normal difficulty cases that timed out in the full campaign report.
// Without --report the real runner fails if none of the four attempts finishes.
for (const [mission, players, seed=11] of [[21, 1], [28, 1], [30, 2], [32, 1],
  [11,1,37],[11,1,193],[26,1,37],[26,1,73],[26,1,193]]) {
  test(`Normal mission ${mission} is finishable with ${players === 1 ? 'one player' : 'two players'} and three reserves (seed ${seed})`, () => {
    const result = spawnSync(process.execPath, [
      'tools/bot-run.ts', String(mission), `--seed=${seed}`, `--players=${players}`, '--lives=3', '--max=300', '--tries=4',
    ], { encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
}

for (const [mission,players,seed] of [[1,1,193],[19,2,37],[19,2,73]]) {
  test(`retrieving the cave worker or missing a transfer leaves a way up on M${mission} seed ${seed}`,()=>{
    const run=spawnSync(process.execPath,[
      'tools/bot-run.ts', String(mission),`--players=${players}`,`--seed=${seed}`,'--lives=3','--tries=1','--max=300'
    ],{encoding:'utf8'});
    assert.ifError(run.error);
    assert.equal(run.status,0,run.stdout+run.stderr);
  });
}
