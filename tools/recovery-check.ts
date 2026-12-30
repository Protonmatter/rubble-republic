import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';

export async function checkRecovery(p: Page, download = true) {
  const go = async () => {
    await p.click('[data-a=go][data-v=opts]');
    await p.click('[data-a=go][data-v=recovery]');
  };
  const choose = (text: string) =>
    p.setInputFiles('#restore-file', {
      name: 'progress.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
  const current = () => p.evaluate(() => JSON.parse(localStorage.getItem('rubble-republic.save')!).cleared);
  await p.evaluate(() =>
    localStorage.setItem('rubble-republic.save', JSON.stringify({ v: 1, cleared: [1], server: 'missing.invalid' })),
  );
  await p.reload();
  await go();
  if (download) {
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=export]')]);
    const payload = await (await file.createReadStream()).toArray();
    const exported = JSON.parse(Buffer.concat(payload).toString());
    assert.deepEqual(exported.cleared, [1]);
    assert.equal(exported.server, undefined);
  }
  await choose('{"v":2,"cleared":[8]}');
  await p.getByText(/valid version 1/).waitFor();
  assert.equal(await p.locator('[data-a=confirm-restore]').count(), 0);
  const incoming = JSON.stringify({v: 1, cleared: [2, 3], grid: '12' + '0'.repeat(96)});
  await choose(incoming);
  await p.getByText(/incoming yard has 2 tiles/).waitFor();
  await p.click('[data-a=cancel-restore]');
  assert.equal(await p.locator('[data-a=confirm-restore]').count(), 0);
  assert.deepEqual(await current(), [1]);
  await choose(incoming);
  await p.getByText(/2 clears and 0 records/).waitFor();
  assert.deepEqual(await current(), [1]);
  await p.click('[data-a=confirm-restore]');
  assert.deepEqual(await current(), [2, 3]);
  await p.reload();
  await go();
  await p.click('[data-a=previous]');
  await p.click('[data-a=confirm-restore]');
  await p.reload();
  assert.deepEqual(await current(), [1]);

  // A half-confirmed erase must not redraw the next screen while its file picker is open.
  await p.click('[data-a=go][data-v=opts]');
  await p.click('[data-a=erase]');
  await p.click('[data-a=go][data-v=recovery]');
  const [picker] = await Promise.all([p.waitForEvent('filechooser'), p.click('#restore-file')]);
  await p.waitForTimeout(3700);
  await picker.setFiles({ name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"cleared":[7]}') });
  await p.locator('[data-a=confirm-restore]').waitFor({ timeout: 5000 });
  assert.deepEqual(await current(), [1]);
  await p.reload();

  // The last undo left [2,3] in the backup. A damaged primary must never displace it.
  await p.evaluate(() => localStorage.setItem('rubble-republic.save', '{'));
  await p.reload();
  await go();
  await choose('{"v":1,"cleared":[5]}');
  await p.getByText(/previous backup stays/).waitFor();
  await p.click('[data-a=confirm-restore]');
  assert.deepEqual(await current(), [5]);
  assert.equal(await p.evaluate(() => localStorage.getItem('rubble-republic.save.damaged')), '{');
  await p.reload();
  await go();
  await p.click('[data-a=previous]');
  await p.click('[data-a=confirm-restore]');
  assert.deepEqual(await current(), [2, 3]);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForSelector('[data-a=go][data-v=new]');
}
