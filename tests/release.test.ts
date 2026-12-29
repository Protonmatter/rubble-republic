import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

test('all six native launch checks precede publication', () => {
  const workflow = readFileSync('.github/workflows/release.yml', 'utf8');
  const [checks, publish] = workflow.split('\n  publish:');
  assert.doesNotMatch(checks, /gh release /);
  assert.match(checks, /actions\/upload-artifact@v7\b/);
  assert.match(checks, /actions\/download-artifact@v8\b/);
  assert.match(publish, /actions\/download-artifact@v8\b/);
  assert.match(publish, /needs: start/);
  assert.match(publish, /gh release create/);
  for (const os of ['mac', 'linux', 'win'])
    for (const arch of ['arm64', 'x64']) assert.ok(checks.includes('target: ' + os + '-' + arch));
});
test('a Normal diagnostic reports rather than failing a bot timeout', () => {
  const probe = spawnSync(process.execPath, ['tools/bot-run.ts', '1', '--lives=3', '--max=1', '--tries=1', '--report'], {
    encoding: 'utf8',
  });
  assert.equal(probe.status, 0);
  assert.match(
    probe.stdout,
    /^mission,players,reserves,seed,attempt,won,ticks,deaths,wipes,x,y,goal,done,need\n1,1,3,12,1,false,/,
  );
});
