// Browser regression for the production bundle. Each seat owns an isolated profile.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { startServer } from '../src/server/server.ts';
import { SITE_COUNT } from '../src/content/sites.ts';
import { resolve } from 'node:path';

import type { State } from '../src/sim/state.ts';
import type { NetSession } from '../src/net/session.ts';
declare const __rr: { s: State; sess: NetSession; ui: { screen: string } };
const relay = await startServer({ dir: resolve('dist/web'), host: '127.0.0.1', port: 0, quiet: true });
const address = '127.0.0.1:' + relay.port;
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--mute-audio'],
});
const errors: string[] = [];
const click = async (p: Page, action: string, value?: string) =>
  p.click('[data-a="' + action + '"]' + (value ? '[data-v="' + value + '"]' : ''));
const ready = async (p: Page) => p.waitForSelector('#boot', { state: 'detached' });
async function seat(clears: number) {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (err) => errors.push(err.message));
  await p.goto('http://' + address + '/');
  await ready(p);
  await p.evaluate(
    (n) =>
      localStorage.setItem(
        'rubble-republic.save',
        JSON.stringify({ v: 1, cleared: Array.from({ length: n }, (_, i) => i + 1), opt: { reduced: true } }),
      ),
    clears,
  );
  await p.reload();
  await ready(p);
  return p;
}
try {
  mkdirSync('.shots', { recursive: true });
  const host = await seat(SITE_COUNT);
  const reset = async () => {
    await host.reload();
    await ready(host);
  };
  for (const [action, value, key] of [
    ['shock', '', 'aftershocks-v1'],
    ['circuit', 'rail', 'rush-rail-v1'],
    ['port-job', 'practice', 'practice-port-'],
  ]) {
    await click(host, 'go', 'board');
    await click(host, 'go', 'jobs');
    await click(host, action, value);
    await host.waitForFunction((key) => __rr.s.job?.key.startsWith(key) && __rr.s.time > 20, key);
    await reset();
  }
  await click(host, 'go', 'crew');
  await click(host, 'tab', 'bosses');
  await click(host, 'view-kit', 'baron');
  await click(host, 'rehearse', '48/1');
  await host.waitForFunction(() => __rr.s.job?.practicePhase === 1 && __rr.s.time > 10);
  await reset();
  for (let id = 41; id <= 48; id++) {
    await click(host, 'go', 'board');
    await click(host, 'region', '7');
    await click(host, 'launch', String(id));
    await host.waitForFunction(() => __rr.s.phase === 'play' || (__rr.s.phase === 'cut' && __rr.s.cutT > 10));
    if (await host.evaluate('__rr.s.phase==="cut"')) await host.keyboard.press('Tab');
    await host.waitForFunction((id) => __rr.s.mission === id && __rr.s.time > 35, id);
    await host.screenshot({ path: '.shots/rail-' + id + '.png' });
    await reset();
  }
  const guest = await seat(0);
  for (const page of [host, guest]) await click(page, 'go', 'friends');
  await click(host, 'host');
  await host.waitForFunction(() => !!__rr.sess?.code);
  const code = await host.evaluate<string>('__rr.sess.code');
  await guest.fill('#invitation', 'Rubble Republic  ' + address + '  Room ' + code);
  await click(guest, 'parse-invite');
  assert.equal(await guest.inputValue('#code'), code);
  await click(guest, 'watch');
  await guest.waitForFunction(() => __rr.sess?.live && __rr.sess.watching);
  await guest.keyboard.press('Escape');
  await click(guest, 'go', 'lobby');
  await click(guest, 'promote');
  await guest.waitForFunction(() => __rr.sess?.slot === 1 && __rr.s.players[1].on);
  await host.keyboard.press('Escape');
  await click(host, 'go', 'lobby');
  for (const p of [host, guest]) {
    await p.selectOption('#vote-job', 'plus');
    await p.selectOption('#vote-site', '42');
    await click(p, 'ballot', 'yes');
  }
  await host.waitForFunction(() => __rr.sess.lobby.filter((x) => x?.ready).length === 2);
  await click(host, 'dispatch');
  for (const p of [host, guest])
    await p.waitForFunction(
      () => __rr.s.mission === 42 && __rr.s.job?.mode === 'plus' && !__rr.ui.screen && __rr.s.time > 90,
    );
  assert.deepEqual(
    await guest.evaluate('JSON.parse(localStorage.getItem("rubble-republic.save")).cleared'),
    [],
  );
  // Keep the roster open during a dedicated relay handoff. The former guest
  // must be able to launch and share immediately, with their existing ballot.
  await host.evaluate(() => __rr.sess.command({ c: 'go', m: 0 }));
  await guest.waitForFunction(() => __rr.s.phase === 'hub');
  await guest.keyboard.press('Escape');
  await click(guest, 'go', 'lobby');
  await guest.waitForSelector('#vote-kit');
  assert.equal(await guest.locator('[data-a="dispatch"]').count(), 0);
  await host.close();
  await guest.waitForFunction(() => __rr.sess.host === 1 && document.querySelector('#crew-status')?.textContent?.includes('P2 HOST'));
  for (const action of ['dispatch', 'propose'])
    assert.ok(await guest.locator('[data-a="' + action + '"]').isVisible(), 'new host needs ' + action);
  assert.equal(await guest.inputValue('#vote-site'), '42');
  assert.deepEqual(errors, []);
  console.log(
    'All railway launches, jobs, rehearsal, invitation, promotion, host transfer and a mixed-profile NG+ crew passed.',
  );
} finally {
  await browser.close();
  await relay.close();
}
