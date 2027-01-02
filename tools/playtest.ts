import { checkTemporary, checkUnsavedRestart, checkBoardAndYard } from './quality-check.ts';
import { chromium, type Page } from 'playwright-core';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import {checkRecovery} from './recovery-check.ts';
import { checkAudio } from './audio-check.ts';
import { checkSeams } from './split-check.ts';
import { checkThumbs } from './touch-check.ts';
mkdirSync('.shots', { recursive: true });
let url = process.argv[2],
  srv: ReturnType<typeof spawn> | null = null;
if (!url) {
  srv = spawn(process.execPath, ['dist/server/server.mjs', '--port=7812'], { stdio: 'ignore' });
  url = 'http://127.0.0.1:7812/';
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(url + 'healthz')).ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}
const root = '/opt/pw-browsers',
  exe =
    process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : root + '/' + readdirSync(root)[0]);
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--mute-audio'] });
import assert from 'node:assert/strict';
const errors: string[] = [];
const open = async (cleared: number[] = []) => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector('#boot', { state: 'detached' });
  if (cleared.length) {
    await p.evaluate((ids) => localStorage.setItem('rubble-republic.save', JSON.stringify({ v: 1, cleared: ids })), cleared);
    await p.reload();
    await p.waitForSelector('#boot', { state: 'detached' });
  }
  return p;
};
const click = (p: Page, a: string, v = '') => p.click('[data-a="' + a + '"]' + (v ? '[data-v="' + v + '"]' : ''));
const shot = (p: Page, k: string) => p.screenshot({ path: '.shots/' + k + '.png' });
const until = async (p: Page, fn: string) => {
  const end = Date.now() + 20000;
  while (!(await p.evaluate(fn))) {
    assert.ok(Date.now() < end, 'Timed out waiting for ' + fn);
    await p.waitForTimeout(80);
  }
};
try {
  for (const failures of [1, 2]) await checkTemporary(open, failures);
  await checkUnsavedRestart(open);
  await checkBoardAndYard(open);
  console.log('Temporary campaigns, stamp navigation and Test Yard undo passed');
  for(const standalone of [false,true]){
    const page=await open();
    if(standalone){
      await page.context().setOffline(true);
      // Serve just the HTML from disk. All external requests stay offline.
      await page.route('https://offline.invalid/',route=>route.fulfill({path:'dist/rubble-republic.html',contentType:'text/html'}));
      await page.goto('https://offline.invalid/');
      await page.waitForSelector('#boot',{state:'detached'});
    }
    await checkRecovery(page);
    await page.evaluate(()=>localStorage.setItem('rubble-republic.save','{'));
    await page.reload();
    await page.locator('#save-warning').waitFor();
    await click(page,'go','opts');await click(page,'fps');
    assert.equal(await page.evaluate(()=>localStorage.getItem('rubble-republic.save')),'{');
    // Starting over is the player's choice, so it must replace a damaged save for good.
    const stored=()=>page.evaluate(()=>[localStorage.getItem('rubble-republic.save'),localStorage.getItem('rubble-republic.save.damaged')]);
    const partial='{"v":1,"cleared":[1,"bad",3]}';
    await page.evaluate(raw=>localStorage.setItem('rubble-republic.save',raw),partial);
    await page.reload();
    await page.locator('#save-warning').waitFor();
    await click(page,'go','opts');await click(page,'erase');await click(page,'erase');
    assert.equal(await page.locator('.msg').textContent(),'Progress erased.');
    await page.reload();
    await page.waitForSelector('#boot',{state:'detached'});
    let [save,aside]=await stored();
    assert.deepEqual(JSON.parse(save!).cleared,[]);assert.equal(aside,partial);
    assert.equal(await page.locator('#save-warning').isHidden(),true);
    await page.evaluate(()=>localStorage.setItem('rubble-republic.save','{'));
    await page.reload();
    await page.locator('#save-warning').waitFor();
    await click(page,'go','new');
    await page.getByText('Your stored save is damaged').waitFor();
    await click(page,'new');
    await until(page,'!!window.__rr?.sess');
    [save,aside]=await stored();
    assert.deepEqual(JSON.parse(save!).cleared,[]);assert.equal(aside,'{');
    // A campaign that cannot be saved starts only after the player has read why.
    const newer='{"v":1,"cleared":[1,2,3]}';
    await page.evaluate(()=>localStorage.setItem('rubble-republic.save','{"v":1,"cleared":[1,2]}'));
    await page.reload();
    await page.waitForSelector('#boot',{state:'detached'});
    await click(page,'go','new');await click(page,'diff','2');
    await page.evaluate(raw=>localStorage.setItem('rubble-republic.save',raw),newer);
    await click(page,'new');
    await page.getByText('This campaign will not be saved').waitFor();
    assert.equal(await page.evaluate('!!__rr.sess'),false);
    assert.equal(await page.locator('[data-a=diff][data-v="2"]').getAttribute('aria-pressed'),'true');
    await page.getByText('Play without saving').click();
    await until(page,'!!window.__rr?.sess');
    assert.equal((await stored())[0],newer);
    await page.close();
  }
  console.log('Browser and offline recovery, backup and unreadable data passed');
  const setup=await open([1,2,3,4,5,6,7,8]);
  await click(setup,'go','new');
  await click(setup,'diff','2');
  await click(setup,'lock');
  await click(setup,'back');
  await setup.reload();
  await click(setup,'continue');
  assert.deepEqual(await setup.evaluate('__rr.s.rules'),{diff:1,lives:3,lock:false});
  assert.equal(await setup.evaluate('__rr.s.cleared.length'),8);
  await setup.close();
  await checkAudio(b, url);
  const p = await open([1]);
  await shot(p, 'title');
  await click(p, 'go', 'same');
  await shot(p, 'same');
  await click(p, 'pair');
  await until(p, '__rr.s.players[1].on && __rr.s.tick>165');
  await p.evaluate('__rr.s.players[1].x=1750');
  await until(p, '__rr.R.views.length===2');
  await shot(p, 'split');
  await p.keyboard.press('Escape');
  await click(p, 'go', 'kits');
  await shot(p, 'kits');
  await click(p, 'back');
  await click(p, 'hub');
  await until(p, '__rr.R.views.length===0');
  await p.keyboard.press('F2');
  await until(p, '!__rr.s.players[1].on');
  await p.keyboard.press('F2');
  await until(p, '__rr.s.players[1].on');
  await p.evaluate(`for(let i=2;i<4;i++){__rr.sess.join('mags',0);__rr.s.players[i].x=1450+i*70}`);
  await until(p, '__rr.R.views.length===4');
  assert.equal(await p.evaluate('__rr.R.vw'),640,'split layouts need only one display-sized canvas');
  await shot(p, 'four');
  await checkSeams(p);
  await p.evaluate('__rr.go(23)');
  await until(p, "__rr.s.phase==='play' && __rr.s.mission===23");
  await p.evaluate('__rr.s.players[1].y-=610');
  await until(p, '__rr.R.views.length>=2');
  await shot(p, 'vertical');
  await p.close();
  console.log('Local pair, F2, split, regroup and four seat display passed');
  const beginner = await open();
  await click(beginner, 'go', 'how');
  await click(beginner, 'bind', 'jump');
  await beginner.keyboard.press('b');
  await click(beginner, 'back');
  await click(beginner, 'go', 'new');
  await click(beginner, 'new');
  await until(beginner, "__rr.s.phase==='cut' && __rr.s.cutT>10");
  await beginner.keyboard.press('Tab');
  await until(beginner, "__rr.s.phase==='play'&&__rr.s.time>225");
  await beginner.keyboard.down('d');
  await until(beginner, '__rr.s.players[0].x>=125');
  await beginner.keyboard.up('d');
  assert.equal(await beginner.evaluate('__rr.R.labels(0).jump'), 'B');
  await shot(beginner, 'hint');
  await beginner.close();
  const q = await open([1]);
  await click(q, 'go', 'board');
  await shot(q, 'board');
  assert.ok(await q.locator('[data-a=launch][data-v="3"]').isDisabled());
  assert.ok(await q.locator('[data-a=launch][data-v="2"]').isEnabled());
  await click(q, 'go', 'jobs');
  await shot(q, 'jobs');
  for (const mode of ['weekly', 'survival', 'rush', 'dock', 'dig']) {
    await click(q, 'job', mode);
    await until(q, `__rr.s.job?.mode==='${mode}'&&__rr.s.time>8`);
    if (mode === 'dock') {
      await q.evaluate('__rr.s.players[0].x=600');
      await until(q, '__rr.s.time>232');
      await shot(q, 'dock');
    }
    await q.keyboard.press('Escape');
    await click(q, 'retry');
    await until(q, '__rr.s.wipes===1');
    await q.keyboard.press('Escape');
    await click(q, 'hub');
    await until(q, "__rr.s.phase==='hub'&&!__rr.s.job");
    assert.deepEqual(await q.evaluate('__rr.s.cleared'), [1]);
    await q.keyboard.press('Escape');
    await click(q, 'go', 'board');
    await click(q, 'go', 'jobs');
  }
  await click(q, 'back');
  await click(q, 'go', 'yard');
  await click(q, 'brush', '3');
  await click(q, 'paint', '94');
  await shot(q, 'yard');
  await click(q, 'job', 'yard');
  await until(q, '__rr.s.job?.grid[94]==="3"');
  await q.reload();
  await q.waitForSelector('#boot', { state: 'detached' });
  await click(q, 'go', 'board');
  await click(q, 'go', 'yard');
  assert.equal(await q.locator('[data-a=paint][data-v="94"]').getAttribute('class'), 'tile mat3');
  await click(q, 'cleargrid');
  await click(q, 'back');
  await click(q, 'launch', '2');
  await until(q, '__rr.s.mission===2');
  await q.close();
  console.log('Board locks, all special jobs, retry, exit and saved yard passed');
  const touch = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  touch.on('pageerror', (e) => errors.push(e.message));
  await touch.goto(url);
  await touch.waitForSelector('#boot', { state: 'detached' });
  await touch.tap('[data-v=board]');
  await touch.tap('[data-a=launch][data-v="1"]');
  assert.equal(await touch.evaluate('__rr.ui.screen'),'board');
  assert.match(await touch.locator('#plan').innerText(),/Break Room/);
  await touch.tap('[data-a=deploy]');
  await until(touch,"__rr.s.phase==='cut'");
  await touch.reload();
  await touch.tap('[data-v=board]');
  await touch.tap('[data-v=jobs]');
  await touch.tap('[data-v=dig]');
  await until(touch, '__rr.s.time>45');
  await shot(touch, 'portrait');
  assert.match(await touch.locator('#briefing').innerText(), /Etta Core/);
  await checkThumbs(touch);
  await touch.close();
  for (const cleared of [[1, 7], []]) {
    const h = await open(cleared),
      g = await open();
    if (cleared.length) {
      await click(h, 'continue');
      await h.evaluate('__rr.go(1)');
    } else {
      await click(h, 'go', 'new');
      await click(h, 'new');
    }
    await until(h, "__rr.s.phase==='cut' && __rr.s.cutT>6");
    await h.keyboard.press('Tab');
    await until(h, "__rr.s.phase==='play'");
    await h.evaluate(
      `{const s=__rr.s; const sp=s.props.find(p=>p.k==='spire');Object.assign(s.players[0], {x:sp.x,y:sp.y,inv:1500})}`,
    );
    await until(h, '__rr.s.goalDone');
    await h.keyboard.press('Escape');
    await click(h, 'go', 'friends');
    await h.fill('#name', 'Host');
    await click(h, 'host');
    await until(h, '__rr.sess?.code');
    const code = await h.evaluate<string>('__rr.sess.code');
    await click(g, 'go', 'friends');
    await g.fill('#name', 'Newcomer');
    await g.fill('#code', code);
    await g.click('form [data-a=join]');
    await until(g, '__rr.sess?.live && __rr.s.players[1].on');
    await Promise.all([h.keyboard.down('d'), g.keyboard.down('d')]);
    await until(g, "__rr.s.phase==='won' && __rr.s.pt>115");
    await shot(g, cleared.length ? 'replay-guest' : 'first-guest');
    await g.reload();
    await g.waitForSelector('#boot', { state: 'detached' });
    assert.match(await g.locator('#ui .hot').innerText(), /Continue/i);
    const save = await g.evaluate(() => JSON.parse(localStorage.getItem('rubble-republic.save')!));
    assert.deepEqual(save.cleared, [1]);
    assert.equal(Object.values(save.book.mastery)[0], 1);
    console.log('Guest retained only mission 1 after reload. Prior host clears', cleared);
    await g.close();
    await h.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  srv?.kill();
}
