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
  assert.match(publish, /gh release create .*--verify-tag --draft /);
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

test('PR rehearsals build on native runners and leave no downloadable release',()=>{
 const wf=readFileSync('.github/workflows/native.yml','utf8');
 assert.match(wf,/pull_request:/);assert.match(wf,/contents: read/);
 assert.doesNotMatch(wf,/upload-artifact|gh release|contents: write/);
 for(const os of ['mac','win','linux'])for(const arch of ['x64','arm64'])assert.ok(wf.includes('target: '+os+'-'+arch));
 assert.match(wf,/node tools\/package.ts/);assert.match(wf,/node tools\/desktop.ts/);
});

test('a versioned release reuses the PR checks and includes its offline player guide', () => {
  const workflow = readFileSync('.github/workflows/release.yml', 'utf8');
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(ci, /^  workflow_call:$/m);
  assert.match(ci, /node tools\/coop-check.ts/);
  assert.match(ci, /deploy\/test-stack.sh/);
  assert.match(workflow, /verify:\s+uses: .\/.github\/workflows\/ci.yml\s+build:\s+needs: verify/);
  assert.match(workflow, /test "\$GITHUB_REF_NAME" = "\$expected"/);
  assert.match(workflow, /sha256sum RubbleRepublic-\* rubble-republic.html play-together.html/);
  assert.match(workflow, /gh release create .*release\/play-together.html/);
});
