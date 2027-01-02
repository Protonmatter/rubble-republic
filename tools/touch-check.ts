// Two thumbs on a phone during play. Real touch events, so the browser's own scrolling and zooming take part.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

type Spot = { x: number; y: number };
export async function checkThumbs(p: Page): Promise<void> {
  const cdp = await p.context().newCDPSession(p);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...at: Spot[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map((q, id) => ({ ...q, id })) });
  const bits = () => p.evaluate('__rr.I.touchBits') as Promise<number>;
  const spot = async (selector: string): Promise<Spot> => {
    const r = (await p.locator(selector).boundingBox())!;
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  await p.evaluate(`globalThis.loose = 0; for (const t of ['touchstart', 'touchmove'])
    addEventListener(t, e => { if (!e.defaultPrevented) globalThis.loose++ })`);
  const fire = await spot('[data-b=fire]'), home = await spot('.stick');

  // Well away from the stick: it should come to the thumb, then steer while the other thumb fires.
  const left = { x: home.x + 20, y: home.y - 130 };
  await send('touchStart', left);
  const moved = await spot('.stick');
  assert.ok(Math.hypot(moved.x - left.x, moved.y - left.y) < 2, 'the stick comes to the thumb');
  await send('touchMove', { x: left.x + 45, y: left.y });
  assert.equal(await bits(), 2, 'right');
  await send('touchStart', { x: left.x + 45, y: left.y }, fire);
  assert.equal(await bits(), 2 | 32, 'right and fire');
  await send('touchMove', { x: left.x - 60, y: left.y }, { x: fire.x - 8, y: fire.y - 10 });
  assert.equal(await bits(), 1 | 32, 'turned back while firing');
  await send('touchEnd');
  assert.equal(await bits(), 0, 'nothing stays pressed');
  const rest = await spot('.stick');
  assert.ok(Math.hypot(rest.x - home.x, rest.y - home.y) < 2, 'the stick goes home');

  // Both thumbs on empty space. The page must not get either of them.
  const a = { x: 150, y: 420 }, b = { x: 330, y: 400 };
  await send('touchStart', a, b);
  for (let i = 1; i <= 6; i++) await send('touchMove', { x: a.x - i * 8, y: a.y - i * 12 }, { x: b.x + i * 6, y: b.y - i * 12 });
  await send('touchEnd');
  assert.equal(await p.evaluate('globalThis.loose'), 0, 'no touch reaches the page during play');
  assert.equal(await p.evaluate('visualViewport.scale'), 1);

  // The layer covers the screen, so make sure Pause still sits above it.
  await p.tap('#pause');
  assert.equal(await p.evaluate('__rr.ui.screen'), 'pause');
  await p.tap('[data-a=resume]');
  assert.equal(await p.evaluate('__rr.ui.screen'), '');
  await cdp.detach();
}
