// Verify the actual decoded art in the offline game, including unlock boundaries.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { HEROES } from '../src/content/heroes.ts';
import { bosses } from '../src/client/field-guide.ts';

export async function checkArt(page: Page) {
  const click = (action: string, value = '') =>
    page.click('[data-a="' + action + '"]' + (value ? '[data-v="' + value + '"]' : ''));
  await page.waitForSelector('#boot', { state: 'detached' });
  await click('go', 'crew');
  assert.equal(await page.locator('[data-a=view-kit]').count(), 18);
  await click('view-kit', 'etta');
  assert.equal(await page.locator('[data-a=choose-kit]').count(), 0);
  await click('gallery');
  assert.equal(await page.locator('.album span').innerText(), '1 / 3');
  await click('turn', 'sparks');
  assert.equal(await page.locator('.album canvas').getAttribute('data-print'), 'sparks');

  await page.evaluate(() =>
    localStorage.setItem(
      'rubble-republic.save',
      JSON.stringify({
        v: 1,
        cleared: Array.from({ length: 48 }, (_, i) => i + 1),
        book: { mastery: { mags: 3 } },
        opt: { reduced: true },
      }),
    ),
  );
  await page.reload();
  await page.waitForSelector('#boot', { state: 'detached' });
  await click('go', 'crew');
  await click('uniform');
  assert.equal(await page.locator('[data-a=uniform]').getAttribute('aria-pressed'), 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [tab, ids] of [
    ['heroes', HEROES.map((h) => h.id)],
    ['bosses', bosses.map((b) => b.id)],
  ] as const) {
    await click('tab', tab);
    // Dispatch the taps together so all 31 entries can be exercised on CI.
    const checked = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll<HTMLElement>('[data-a=view-kit]')).map(
        (el) => el.dataset.v!,
      );
      const visible = (selector: string) => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
        return canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
          .data.some((v, i) => i % 4 === 3 && v === 255);
      };
      return ids.filter((id) => {
        document.querySelector<HTMLElement>('[data-a=view-kit][data-v="' + id + '"]')!.click();
        const root = document.querySelector('#ui')!;
        return (
          root.scrollWidth <= root.clientWidth &&
          visible('.dossier [data-print="' + id + '"]') &&
          visible('#audition')
        );
      });
    });
    assert.deepEqual(checked, ids);
  }
  await click('gallery');
  assert.match(await page.locator('.album span').innerText(), /\/ 31$/);
  await click('back');
  await click('back');
  await page.setViewportSize({ width: 960, height: 540 });
  await click('go', 'board');
  await click('region', '5');
  assert.equal(await page.locator('[data-v="30"] canvas[data-sprite^="pin/"]').count(), 2);
  await click('region', '6');
  // A backdrop decoded on its first draw stalls the start of a mission on slow machines.
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage as (...a: unknown[]) => void;
    const seen: string[] = ((window as unknown as { backdrops: string[] }).backdrops = []);
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
      const im = a[0] as { width: number; height: number };
      if (im.width === 864 && im.height === 1152) seen.push(im instanceof ImageBitmap ? 'ready' : 'late');
      return draw.apply(this, a);
    } as typeof CanvasRenderingContext2D.prototype.drawImage;
  });
  await click('launch', '36');
  await page.waitForFunction('__rr.s.phase==="cut" && __rr.s.cutT>14');
  await page.keyboard.press('Space');
  await page.waitForFunction('__rr.s.cutLine===1 && __rr.s.cutT>5');
  await page.keyboard.press('Tab');
  await page.waitForFunction('__rr.s.phase==="play" && __rr.s.mission===36 && __rr.s.time>20');
  const backdrops = (await page.evaluate('backdrops')) as string[];
  assert.ok(backdrops.length, 'the briefing draws its district backdrop');
  assert.ok(!backdrops.includes('late'), 'district backdrops are decoded while the game loads');
  assert.deepEqual(await page.evaluate('__rr.R.uniforms'), ['mags']);
  console.log(
    'All 31 offline profiles and animations, prints, twin pins, mastery outfit and skippable reveal passed',
  );
}
