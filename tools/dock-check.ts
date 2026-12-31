import {checkArt} from './art-check.ts';
// Verify the production single file with the network disconnected.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { blueprint, PARTIES } from '../src/content/break.ts';
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ??
    (existsSync('/usr/bin/google-chrome')
      ? '/usr/bin/google-chrome'
      : '/opt/pw-browsers/' + readdirSync('/opt/pw-browsers')[0]),
  args: ['--no-sandbox', '--mute-audio'],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(12000);
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await page.context().setOffline(true);
  await page.route('https://offline.invalid/', (r) =>
    r.fulfill({ path: 'dist/rubble-republic.html', contentType: 'text/html' }),
  );
  await page.goto('https://offline.invalid/');
  await checkArt(page);
  const click = async (a: string, v = '') => page.click(`[data-a="${a}"]` + (v ? `[data-v="${v}"]` : ''));
  async function title() {
    await page.reload();
    await page.waitForSelector('#boot', { state: 'detached' });
    await page.waitForSelector('[data-v="board"]');
  }
  await page.evaluate(() =>
    localStorage.setItem(
      'rubble-republic.save',
      JSON.stringify({ v: 1, cleared: Array.from({ length: 40 }, (_, i) => i + 1) }),
    ),
  );
  await title();
  await click('go', 'crew');
  await click('view-kit', 'bruno');
  await click('choose-kit');
  await click('go', 'board');
  await click('region', '6');
  assert.equal(await page.locator('[data-a=launch]').count(), 8);
  await click('launch', '33');
  await page.waitForFunction('__rr.s.phase==="cut"&&__rr.s.cutT>1');
  await page.keyboard.press('Tab');
  await page.waitForFunction('__rr.s.mission===33&&__rr.s.time>15');
  assert.equal(await page.evaluate('__rr.s.players[0].hero'), 'bruno');
  await page.keyboard.down('KeyT');
  await page.keyboard.down('KeyL');
  await page.waitForFunction('__rr.s.players[0].tool===1');
  await page.keyboard.up('KeyL');
  await page.keyboard.up('KeyT');
  for (let n = 34; n <= 40; n++) {
    await page.evaluate(`__rr.go(${n})`);
    if (await page.evaluate('__rr.s.phase==="cut"')) {
      await page.waitForFunction('__rr.s.cutT>1');
      await page.keyboard.press('Tab');
    }
    await page.waitForFunction(`__rr.s.mission===${n}&&__rr.s.time>10`);
  }
  await title();
  await click('go', 'board');
  await click('go', 'studio');
  await page.setViewportSize({width:390,height:844});
  await click('material', '2');
  const cell = page.locator('[data-a=tile][data-v="95"]');
  assert.ok((await cell.boundingBox())!.width >= 36);
  await cell.scrollIntoViewIfNeeded();
  const offset = () => page.locator('.site-viewport').evaluate(el => el.scrollLeft);
  const scrolled = await offset();
  assert.ok(scrolled > 0);
  await click('tile', '95');
  assert.equal(await offset(),scrolled);
  await click('site-undo');
  assert.equal(await offset(),scrolled);
  await page.setViewportSize({width:960,height:540});
  const before = await page.locator('[data-a=tile][data-v="95"]').innerText();
  assert.equal(before, '');
  await click('site-undo', 'redo');
  const download = page.waitForEvent('download');
  await click('share-site');
  const file = await download,
    path = await file.path();
  assert.ok(path);
  const { readFile } = await import('node:fs/promises');
  assert.equal(blueprint(await readFile(path, 'utf8'))[95], '2');
  await click('starter');
  await page.setInputFiles('#blueprint', path);
  await page.getByText(/Site imported/).waitFor();
  assert.equal(await page.locator('[data-a=tile][data-v="95"]').innerText(), '2');
  await click('test-site');
  await page.waitForFunction('__rr.s.job?.mode==="studio"&&__rr.s.time>10');
  await title();
  await click('go', 'board');
  await click('go', 'jobs');
  await click('go', 'mix');
  await page.selectOption('#mix-site', '33');
  await page.focus('#mix-site');
  await page.evaluate('__rr.ui.adjust(1)');
  assert.equal(await page.inputValue('#mix-site'), '34');
  await click('mix', '0');
  await click('mix', '8');
  await click('start-mix', 'plus');
  await page.waitForFunction('__rr.s.job?.key==="plus-34-257"&&__rr.s.time>10');
  for (const id of PARTIES) {
    await title();
    await click('go', 'board');
    await click('go', 'jobs');
    await click('go', 'party');
    await click('party', id);
    await page.keyboard.press('F2');
    await page.waitForFunction(`__rr.s.job?.party==="${id}"&&__rr.s.players[1].on&&__rr.s.time>20`);
  }
  assert.deepEqual(errors, []);
  console.log('Offline roster, all Docklands maps, belt, workshop files, NG+ and all five local events passed');
} finally {
  await browser.close();
}
