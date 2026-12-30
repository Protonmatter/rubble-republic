// Probe the game's final mix before Chromium's muted output. No microphone needed.
import type { Browser } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clips } from '../src/client/clips.ts';

declare const probe: { active:number; sounds: number[]; loops: number[]; level: () => number };

export async function checkAudio(browser: Browser, url: string): Promise<void> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const probe = { active:0, sounds: [] as number[], loops: [] as number[], level: () => 0 };
    Object.assign(window, { probe });
    const create = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const comp = create.call(this), meter = this.createAnalyser();
      meter.fftSize = 16384;
      comp.connect(meter);
      const samples = new Float32Array(meter.fftSize);
      probe.level = () => {
        meter.getFloatTimeDomainData(samples);
        return samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
      };
      return comp;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration > 2) (this.loop ? probe.loops : probe.sounds).push(args[1] ?? 0);
      probe.active++;
      this.addEventListener('ended',()=>probe.active--,{once:true});
      start.apply(this, args);
    };
  });
  const options = async () => {
    await page.waitForSelector('#boot', { state: 'detached' });
    await page.click('[data-v=opts]');
  };
  const volume = (key: string, value: number) => page.locator('[data-o=' + key + ']').fill(String(value));
  const test = () => page.click('[data-a=soundcheck]');
  try {
    await page.goto(url);
    await options();
    await page.waitForFunction(() => probe.loops.length >= 1);
    await volume('music', 0);
    await volume('sfx', 0);
    await volume('ambience', 0);
    await page.reload();
    await options();
    for (const key of ['music', 'sfx', 'ambience']) assert.equal(await page.inputValue('[data-o=' + key + ']'), '0');
    await test();
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => probe.level()), 0);
    await volume('ambience', 0.7);
    await page.waitForFunction(() => probe.loops.length && probe.level() > 0.002);
    await volume('ambience', 0);
    await page.waitForFunction(() => probe.level() < 0.0001);
    await volume('sfx', 0.8);
    await test();
    await page.waitForFunction(() => probe.level() > 0.02);
    const starts = await page.evaluate(() => probe.sounds);
    for (const key of ['rivet', 'glass', 'cannon'] as const) assert.ok(starts.includes(clips[key][0]), key);

    // A corrupt audio asset must leave the live effects and the game usable.
    await page.route('**/assets/yard.mp3', route => route.fulfill({ body: 'bad mp3' }));
    await page.reload();
    await options();
    await page.waitForFunction(() => probe.level() < 0.0001);
    await test();
    await page.waitForFunction(() => probe.level() > 0.02);
    assert.deepEqual(await page.evaluate(() => probe.sounds), []);

    // The single file must play its embedded sounds on hosts that forbid every connection.
    const single = readFileSync(new URL('../dist/rubble-republic.html', import.meta.url));
    await page.route('**/single.html', route => route.fulfill({
      body: single, contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'unsafe-inline' data: blob:; connect-src 'none'" },
    }));
    await page.goto(new URL('single.html', url).href);
    await options();
    await volume('ambience', 0.7);
    await page.waitForFunction(() => probe.loops.length >= 1, null, { timeout: 10000 });
    // Re-enter several missions, allowing outgoing ambience to fade.
    for (const mission of [2,10,19,26,32,2]){
      await page.evaluate(`if(!__rr.sess)__rr.startLocal(false);__rr.go(${mission})`);
      await page.waitForTimeout(180);
    }
    await page.evaluate('__rr.ui.h.quitGame()');
    await page.waitForTimeout(2200);
    const active=await page.evaluate(()=>probe.active);
    assert.ok(active<=4, 'audio sources still live after returning to title: '+active);
    console.log('Live audio sources after returning to title',active);
    assert.deepEqual(errors, []);
    console.log('Audio playback, saved mute, ambient loops, synth fallback and the single file passed');
  } finally {
    await page.close();
  }
}
