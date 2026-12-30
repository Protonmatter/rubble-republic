import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { KEY } from '../src/client/storage.ts';

type Open = (cleared?: number[]) => Promise<Page>;
const click = (p: Page, action: string, value?: string) =>
  p.click('[data-a="' + action + '"]' + (value ? '[data-v="' + value + '"]' : ''));

export async function checkTemporary(open: Open, failures: number) {
  const p = await open([1, 2, 3]);
  const disk = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)!).cleared, KEY);
  try {
    await click(p, 'go', 'new');
    // Only fail initial writes. Storage can recover while the warning is still on screen.
    await p.evaluate(({ key, failures }) => {
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key && failures-- > 0) throw new DOMException('Full', 'QuotaExceededError');
        put.call(this, k, v);
      };
    }, { key: KEY, failures });
    await click(p, 'new');
    await p.getByText('Play without saving', { exact: true }).click();
    await p.waitForFunction('!!window.__rr.sess');
    assert.deepEqual(await disk(), [1, 2, 3]);
    await p.evaluate("__rr.ui.open('opts')");
    await click(p, 'fps');
    await click(p, 'low');
    assert.deepEqual(await disk(), [1, 2, 3]);
    await click(p, 'go', 'recovery');
    await click(p, 'enable-save');
    await click(p, 'cancel-save');
    assert.deepEqual(await disk(), [1, 2, 3]);
    await click(p, 'enable-save');
    await click(p, 'confirm-save');
    if (failures === 2) {
      // The quota still blocks the first opt-in. No automatic write should
      // have consumed that failure when changing options.
      assert.deepEqual(await disk(), [1, 2, 3]);
      assert.match(await p.locator('.msg').innerText(), /still temporary/i);
      await click(p, 'enable-save');
      await click(p, 'confirm-save');
    }
    assert.deepEqual(await disk(), []);
    assert.deepEqual(await p.evaluate(key => JSON.parse(localStorage.getItem(key + '.backup')!).cleared, KEY), [1, 2, 3]);
  } finally {
    await p.close();
  }
}

export async function checkBoardAndYard(open: Open) {
  const p = await open(Array.from({ length: 13 }, (_, i) => i + 1));
  try {
    await p.evaluate(key => {
      const profile = JSON.parse(localStorage.getItem(key)!);
      profile.book = { stamps: { 'm5-scaffold-1': true } };
      localStorage.setItem(key, JSON.stringify(profile));
    }, KEY);
    await p.reload();
    await p.waitForSelector('#boot', { state: 'detached' });
    await click(p, 'go', 'board');
    assert.match(await p.locator('[data-a=find-stamp]').innerText(), /1 of 14/i);
    for (const id of [10, 13, 10]) {
      await click(p, 'find-stamp');
      assert.equal(await p.locator('.node.selected').getAttribute('data-v'), String(id));
      assert.match(await p.locator('#plan').innerText(), new RegExp('^' + id + '\\.'));
      assert.equal(await p.evaluate('!!window.__rr.sess'), false);
    }
    await click(p, 'find-next');
    assert.equal(await p.locator('.node.selected').getAttribute('data-v'), '14');
    // Reaching Play with the mouse crosses other markers. Keep the requested preview.
    await p.hover('[data-a=launch][data-v="13"]');
    assert.equal(await p.locator('#plan [data-a=deploy][data-v="14"]').count(), 1);
    await click(p, 'go', 'yard');
    const tile = p.locator('[data-a=paint][data-v="94"]');
    await click(p, 'brush', '3');
    await tile.click();
    assert.match(await p.locator('#yard-status').innerText(), /1 tile · Saved/);
    await click(p, 'cleargrid');
    assert.match(await p.locator('#yard-status').innerText(), /0 tiles · Saved/);
    await click(p, 'undo-grid');
    assert.equal(await tile.getAttribute('class'), 'tile mat3');
    await click(p, 'undo-grid');
    assert.equal(await tile.getAttribute('class'), 'tile mat0');
    await click(p, 'redo-grid');
    assert.equal(await tile.getAttribute('class'), 'tile mat3');
    await click(p, 'paint', '93');
    assert.ok(await p.locator('[data-a=redo-grid]').isDisabled());
    assert.equal(await p.evaluate(key => JSON.parse(localStorage.getItem(key)!).grid.slice(93, 95), KEY), '33');
  } finally {
    await p.close();
  }
}

export async function checkUnsavedRestart(open: Open) {
  const p = await open([1]);
  try {
    // Progress earned since the last successful save exists only in memory.
    await p.evaluate(key => {
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key) throw new DOMException('Full', 'QuotaExceededError');
        put.call(this, k, v);
      };
    }, KEY);
    await p.evaluate(`{
      const h = __rr.ui.h;
      h.save.cleared.push(2);
      h.save.book.mastery.mags = 2;
      h.save.book.stamps['m5-scaffold-1'] = true;
      h.persist();
    }`);
    await click(p, 'go', 'new');
    await click(p, 'diff', '2');
    assert.match(await p.locator('#ui').innerText(), /unsaved.*progress/i);
    await p.getByText('Play without saving', { exact: true }).click();
    assert.equal(await p.evaluate('!!__rr.sess'), false);
    assert.match(await p.locator('#ui').innerText(), /export.*first/i);
    const [file] = await Promise.all([p.waitForEvent('download'), click(p, 'export')]);
    const saved = JSON.parse(Buffer.concat(await (await file.createReadStream()).toArray()).toString());
    assert.deepEqual(saved.cleared, [1, 2]);
    assert.equal(saved.book.mastery.mags, 2);
    assert.ok(saved.book.stamps['m5-scaffold-1']);
    await click(p, 'back');
    assert.deepEqual(await p.evaluate('__rr.ui.h.save.cleared'), [1, 2]);
    assert.equal(await p.locator('[data-a=diff][data-v="2"]').getAttribute('aria-pressed'), 'true');
    await click(p, 'new');
    await click(p, 'discard-new');
    await p.waitForFunction('!!__rr.sess');
    assert.equal(await p.evaluate('__rr.s.rules.diff'), 2);
    assert.deepEqual(await p.evaluate('__rr.ui.h.save.cleared'), []);
    assert.deepEqual(await p.evaluate(key => JSON.parse(localStorage.getItem(key)!).cleared, KEY), [1]);
  } finally {
    await p.close();
  }
}
