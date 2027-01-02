// Exercise the production browser build with standard-mapping test inputs.
// Physical pairing, browser drivers and radio latency require separate device tests.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { startServer } from '../src/server/server.ts';
import type { Input } from '../src/client/input.ts';
import type { NetSession } from '../src/net/session.ts';

declare const __rr: { I: Input; sess: NetSession; ui: { screen: string } };
declare global {
  interface Window { fixtures: (null | { buttons: {pressed: boolean}[] })[] }
}

const relay = await startServer({ host: '127.0.0.1', port: 0, dir: resolve('dist/web'), quiet: true });
const origin = 'http://127.0.0.1:' + relay.port;
const errors: string[] = [];
const binary = process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : '/usr/bin/chromium');

async function press(page: Page, index: number, button = 9) {
  await page.evaluate(async ([index, button]) => {
    const frame = () => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    const pad = window.fixtures[index]!;
    pad.buttons[button].pressed = true;
    await frame();
    pad.buttons[button].pressed = false;
    await frame();
  }, [index, button]);
}

try {
  const browser = await chromium.launch({ executablePath: binary, args: ['--no-sandbox', '--mute-audio'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.fixtures = [null, ...Array.from({ length: 4 }, (_, i) => ({
        index: i + 1, mapping: 'standard', connected: true, axes: [0,0,0,0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      }))];
      Object.defineProperty(navigator, 'getGamepads', { value: () => window.fixtures });
      // Fail if the desktop remote button starts a local server instead.
      window.rr = { platform: 'linux', async host() { throw Error('Unexpected desktop server'); },
        async stop() {}, quit() {}, fullscreen() {} };
    });
    await page.goto(origin);
    await page.click('[data-v=same]');
    await page.waitForFunction(() => document.querySelector('#pad-count')?.textContent === '4');
    const buttons = await page.evaluate(() => window.fixtures[1]!.buttons.map(b => {
      b.pressed = true;
      const value = __rr.I.pad(1);
      b.pressed = false;
      return value;
    }));
    assert.deepEqual(buttons, [16,128,32,64,256,64,8192,32,512,0,16384,0,4,8,1,2,0]);
    for (const [mode, base, first] of [['continue',1,2], ['mixed',1,1], ['pair',2,1]] as const) {
      if (mode !== 'continue') await page.click('[data-v=same]');
      await page.click('[data-a=' + mode + ']');
      await page.waitForFunction(() => __rr.sess?.slots.length);
      assert.equal(await page.evaluate(() => __rr.sess.slots.length), base);
      for (let i = first; i < first + 4 - base; i++) await press(page, i);
      assert.deepEqual(await page.evaluate(() => [__rr.sess.slots, __rr.I.primary]), [[0,1,2,3], mode === 'continue' ? 1 : -1]);
      if (mode === 'continue') {
        // A browser can allocate an index below P1 to the replacement for P2.
        await page.evaluate(() => {
          window.fixtures[0] = { ...structuredClone(window.fixtures[2]!), ...{index:0} };
          window.fixtures[2] = null;
        });
        await press(page, 0);
        assert.equal(await page.evaluate(() => __rr.I.primary), 1);
        await page.evaluate(() => { window.fixtures[0]!.buttons[2].pressed = true; });
        await page.waitForFunction(() => __rr.sess.rb.input(1, __rr.sess.rb.s.tick) === 32 &&
          __rr.sess.rb.input(0, __rr.sess.rb.s.tick) === 0);
        await page.evaluate(() => {
          window.fixtures[0]!.buttons[2].pressed = false;
          window.fixtures[2] = { ...structuredClone(window.fixtures[0]!), ...{index:2} };
          window.fixtures[0] = null;
        });
      }
      if (mode === 'mixed') {
        // Index 4 is free, and controller 2 disappeared. The replacement must own seat 3.
        await page.evaluate(() => { window.fixtures[2] = null; });
        await press(page, 4);
        await page.waitForFunction(() => __rr.sess.slots.length === 4 && __rr.I.pads() === 3);
        await page.evaluate(() => { window.fixtures[4]!.buttons[2].pressed = true; });
        await page.waitForFunction(() => __rr.sess.rb.input(2, __rr.sess.rb.s.tick) === 32);
        await page.evaluate(() => {
          window.fixtures[4]!.buttons[2].pressed = false;
          window.fixtures[2] = { ...structuredClone(window.fixtures[4]!), ...{index:2} };
        });
      }
      if (mode === 'pair') {
        await page.keyboard.press('F2');
        await page.waitForFunction(() => __rr.sess.slots.length === 3 && __rr.I.primary === 3);
        await page.keyboard.press('F2');
        await page.waitForFunction(() => __rr.sess.slots.length === 4 && __rr.I.primary === -1);
      }
      await press(page, 1);
      await page.click('[data-a=quit]');
    }
    await page.click('[data-v=friends]');
    await page.fill('#server', origin + '/');
    await page.press('#room', 'Enter');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-a')), 'remote');
    await page.fill('#pass', '   ');
    await page.click('[data-a=remote]');
    assert.match(await page.locator('.msg').innerText(), /ASCII/);
    assert.equal(relay.rooms.size, 0);
    await page.fill('#pass', 'Crew 7');
    await page.click('[data-a=remote]');
    await page.waitForFunction(() => __rr.sess?.live && __rr.I.primary === 1);
    await press(page, 2);
    await page.waitForSelector('[data-v=lobby]');
    assert.equal(await page.evaluate(() => __rr.sess.slots.length), 1);
    await press(page, 1, 1);
    await page.waitForFunction(() => !__rr.ui.screen);
    const phone = await browser.newPage({ hasTouch:true, isMobile:true, viewport:{ width:320, height:568 } });
    phone.on('pageerror', e => errors.push(e.message));
    await phone.addInitScript(() => {
      Object.defineProperty(navigator, 'getGamepads', { value: () => { throw new DOMException('Denied', 'SecurityError'); } });
    });
    await phone.goto(origin);
    await phone.tap('[data-v=friends]');
    await phone.fill('#code', await page.evaluate(() => __rr.sess.code));
    await phone.fill('#jpass', 'Crew 7');
    await phone.tap('form [data-a=join]');
    await phone.waitForFunction(() => __rr.sess?.live && __rr.sess.slots.length === 1);
    await phone.waitForSelector('#touch.on');
    await phone.tap('#pause');
    await phone.waitForSelector('[data-v=lobby]');
    await phone.tap('[data-a=resume]');
    const samples = await phone.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-b=jump]')!;
      const r = el.getBoundingClientRect();
      const touch = new Touch({ identifier: 1, target: el, clientX:r.x+r.width/2, clientY:r.y+r.height/2 });
      for (const type of ['touchstart', 'touchend']) el.dispatchEvent(new TouchEvent(type, {
        changedTouches: [touch], touches: type === 'touchstart' ? [touch] : [], bubbles:true,
      }));
      const bit = () => __rr.I.read({kind:'solo'}) & 16;
      const first = bit();
      __rr.I.consume();
      return [first, bit()];
    });
    assert.deepEqual(samples, [16,0]);
    assert.deepEqual(errors, []);
    console.log('Standard mapping, four independent seats, keyboard changes, remote host, phone join and fast tap passed.');
  } finally { await browser.close(); }
} finally { await relay.close(); }
