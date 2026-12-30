import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileStore, exportSave, parseSave, KEY, DAMAGED } from '../src/client/storage.ts';
import { readProfile } from '../src/client/profile.ts';

function fixture(raw?: string) {
  const files = new Map<string, string>();
  if (raw !== undefined) files.set(KEY, raw);
  const io = {
    blocked: '',
    removeItem: (k: string) => files.delete(k),
    getItem: (k: string) => files.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (io.blocked === k) throw new Error('quota');
      files.set(k, v);
    },
  };
  const store = new ProfileStore(() => io);
  return { io, files, store, s: store.load() };
}
test('missing data is distinct from denied storage or an unreadable original', () => {
  assert.equal(fixture().store.warning, '');
  let denied = true;
  const { io, files } = fixture();
  const store = new ProfileStore(() => {
    if (denied) throw Error();
    return io;
  });
  const live = store.load();
  live.cleared = [3];
  assert.match(store.warning, /session/i);
  assert.equal(store.save(live), false);
  denied = false;
  assert.ok(store.save(live));
  for (const raw of ['{', 'null', '{"v":2}', '{"v":1,"cleared":[1,"bad",3]}']) {
    const { store, s, files } = fixture(raw);
    if (raw.includes('bad')) assert.deepEqual(s.cleared, [1, 3]);
    assert.match(store.warning, /session/i);
    assert.equal(store.save(s), false);
    assert.equal(files.get(KEY), raw);
  }
  assert.equal(JSON.parse(files.get(KEY)!).cleared[0], 3);
});
test('quota failures can be retried and newer data from another tab survives', () => {
  const { store, io, s, files } = fixture();
  io.blocked = KEY;
  s.cleared = [1];
  assert.equal(store.save(s), false);
  assert.match(store.warning, /session/i);
  io.blocked = '';
  assert.ok(store.save(s));
  assert.equal(store.warning, '');
  const newer = JSON.stringify({ v: 1, cleared: [1, 2] });
  files.set(KEY, newer);
  assert.equal(store.save(s), false);
  assert.equal(files.get(KEY), newer);
});
test('progress export excludes connection details, restore keeps local settings and is reversible', () => {
  const { store, s, files } = fixture();
  s.name = 'Private';
  s.server = 'example.com';
  s.opt.sfx = 0;
  s.cleared = [1];
  const keys = s.binds;
  assert.ok(store.save(s));
  const before = files.get(KEY);
  const txt = exportSave(s);
  assert.doesNotMatch(txt, /Private|example.com|binds|server/);
  const other = readProfile({ v: 1, cleared: [2, 7], grid: '1'.repeat(98) });
  const preview = parseSave(exportSave(other));
  assert.deepEqual(s.cleared, [1]);
  assert.ok(store.restore(s, preview));
  assert.equal(files.get(KEY + '.backup'), before);
  assert.equal(s.opt.sfx, 0);
  assert.equal(s.binds, keys);
  assert.equal(s.server, 'example.com');
  assert.deepEqual(s.cleared, [2, 7]);
  assert.equal(s.grid, other.grid);
  assert.ok(store.restore(s, store.previous()));
  assert.deepEqual(s.cleared, [1]);
});
test('refuse oversized, unknown and malformed backups before writing', () => {
  for (const raw of [
    ' '.repeat(1048577),
    'null',
    '{}',
    '{',
    '{"v":1}',
    '{"v":2,"cleared":[]}',
    '{"v":1,"cleared":[-1]}',
    '{"v":1,"cleared":[],"grid":"bad"}',
    '{"v":1,"cleared":[],"book":{"runs":{"bad":1}}}',
  ])
    assert.throws(() => parseSave(raw));
});
test('a failed backup or replacement never changes active progress or the stored original', () => {
  for (const k of [KEY, KEY + '.backup']) {
    const { store, io, s } = fixture(JSON.stringify({ v: 1, cleared: [1] }));
    io.blocked = k;
    assert.equal(store.restore(s, readProfile({ v: 1, cleared: [3] })), false);
    assert.deepEqual(s.cleared, [1]);
    assert.deepEqual(new ProfileStore(() => io).load().cleared, [1]);
  }
});

test('a failed restore keeps the only good backup even if current data is corrupt', () => {
  for (const original of ['{', JSON.stringify({ v: 1, cleared: [1] })]) {
    const { io, files, s, store } = fixture(original);
    const good = JSON.stringify({ v: 1, cleared: [2, 3] });
    files.set(KEY + '.backup', good);
    io.blocked = KEY;
    assert.equal(store.restore(s, store.previous()), false);
    assert.equal(files.get(KEY), original);
    assert.deepEqual(new ProfileStore(() => io).previous().cleared, [2, 3]);
  }
});

test('a confirmed erase replaces a damaged save, sets the original aside and keeps a good backup', () => {
  const good = JSON.stringify({ v: 1, cleared: [2, 3] });
  for (const raw of ['{', '{"v":1,"cleared":[1,"bad",3]}']) {
    const { io, files, s, store } = fixture(raw);
    files.set(KEY + '.backup', good);
    s.opt.sfx = 0;
    assert.ok(store.damaged);
    assert.ok(store.erase(s));
    assert.deepEqual(s.cleared, []);
    assert.equal(store.warning, '');
    assert.equal(files.get(DAMAGED), raw);
    assert.equal(files.get(KEY + '.backup'), good);
    const again = new ProfileStore(() => io), loaded = again.load();
    assert.equal(again.warning, '');
    assert.deepEqual(loaded.cleared, []);
    assert.equal(loaded.opt.sfx, 0);
    // Later progress must reach the disk too.
    s.cleared = [1];
    assert.ok(store.save(s));
    assert.deepEqual(new ProfileStore(() => io).load().cleared, [1]);
  }
});
test('an erase that cannot be stored reports failure and changes nothing', () => {
  const healthy = JSON.stringify({ v: 1, cleared: [1, 2] }), damaged = '{"v":1,"cleared":[1,"bad",3]}';
  for (const [raw, blocked] of [[healthy, KEY], [damaged, KEY], [damaged, DAMAGED]]) {
    const { io, files, s, store } = fixture(raw), before = [...s.cleared];
    io.blocked = blocked;
    assert.equal(store.erase(s), false);
    assert.deepEqual(s.cleared, before);
    assert.equal(files.get(KEY), raw);
    assert.match(store.warning, /session/i);
    io.blocked = '';
    assert.ok(store.erase(s), 'and works once there is room');
  }
  const { files, s, store } = fixture(healthy), newer = JSON.stringify({ v: 1, cleared: [1, 2, 3] });
  files.set(KEY, newer);
  assert.equal(store.erase(s), false);
  assert.equal(files.get(KEY), newer);
});

test('restoring an export over damaged data preserves the last readable backup', () => {
  const incoming = parseSave('{"v":1,"cleared":[5]}');
  for (const raw of ['{', '{"v":1,"cleared":[1,"bad",3]}']) {
    const { io, files, store, s } = fixture(raw);
    const backup = '{"v":1,"cleared":[1,2]}';
    files.set(KEY + '.backup', backup);
    assert.ok(store.damaged);
    assert.ok(store.restore(s, incoming));
    assert.deepEqual(s.cleared, [5]);
    assert.equal(files.get(KEY + '.backup'), backup);
    assert.equal(files.get(DAMAGED), raw);
    const reopened = new ProfileStore(() => io);
    const live = reopened.load();
    assert.deepEqual(live.cleared, [5]);
    assert.ok(reopened.restore(live, reopened.previous()));
    assert.deepEqual(live.cleared, [1, 2]);
  }
});

test('a failed damaged-save import preserves the original and readable backup', () => {
  for (const key of [DAMAGED, KEY]) {
    const { io, files, store, s } = fixture('{');
    files.set(KEY + '.backup', '{"v":1,"cleared":[1,2]}');
    io.blocked = key;
    assert.equal(store.restore(s, parseSave('{"v":1,"cleared":[5]}')), false);
    assert.ok(store.damaged);
    assert.equal(files.get(KEY), '{');
    assert.deepEqual(s.cleared, []);
    assert.deepEqual(store.previous().cleared, [1, 2]);
  }
});

test('restoring after failed saves keeps the progress on screen as the undo copy', () => {
  for (const raw of ['{"v":1,"cleared":[1]}', undefined]) {
    const { io, files, store, s } = fixture(raw);
    io.blocked = KEY;
    s.cleared = [1, 2, 3];
    assert.equal(store.save(s), false);
    io.blocked = '';
    assert.ok(store.restore(s, parseSave('{"v":1,"cleared":[9]}')));
    assert.deepEqual(JSON.parse(files.get(KEY)!).cleared, [9]);
    assert.deepEqual(store.previous().cleared, [1, 2, 3]);
    assert.ok(store.restore(s, store.previous()));
    assert.deepEqual(s.cleared, [1, 2, 3]);
  }
});
test('restoring with nothing to lose leaves an older backup alone', () => {
  const { files, store, s } = fixture();
  files.set(KEY + '.backup', '{"v":1,"cleared":[1,2]}');
  assert.ok(store.restore(s, store.previous()));
  assert.deepEqual(s.cleared, [1, 2]);
  assert.deepEqual(store.previous().cleared, [1, 2]);
});

test('restore keeps the Test Yard as undo even when the first local write failed', () => {
  const { store, io, s } = fixture();
  const grid = '3' + '0'.repeat(97);
  s.grid = grid;
  io.blocked = KEY;
  assert.equal(store.save(s), false);
  io.blocked = '';
  assert.ok(store.restore(s, parseSave('{"v":1,"cleared":[9]}')));
  assert.equal(store.previous().grid, grid);
});

test('temporary campaigns never write automatically and opt-in backs up the original', () => {
  const original = '{"v":1,"cleared":[1,2,3]}';
  const { store, io, files, s } = fixture(original);
  io.blocked = KEY;
  assert.equal(store.erase(s), false);
  io.blocked = '';
  store.startTemporary(s);
  assert.deepEqual(s.cleared, []);
  s.cleared = [1];
  assert.equal(store.save(s), false);
  assert.equal(store.erase(s), false);
  assert.equal(store.restore(s, parseSave('{"v":1,"cleared":[8]}')), false);
  assert.equal(files.get(KEY), original);
  assert.equal(store.sessionOnly, true);
  assert.ok(store.enableSaving(s));
  assert.equal(store.sessionOnly, false);
  assert.deepEqual(store.previous().cleared, [1, 2, 3]);
  assert.deepEqual(new ProfileStore(() => io).load().cleared, [1]);
  s.cleared.push(2);
  assert.ok(store.save(s));
});

test('failed opt-in or a newer save leaves the session isolated and both disk copies intact', () => {
  for (const cause of ['conflict', KEY, KEY + '.backup']) {
    const { store, io, files, s } = fixture('{"v":1,"cleared":[1]}');
    files.set(KEY + '.backup', '{"v":1,"cleared":[7]}');
    store.startTemporary(s);
    if (cause === 'conflict') files.set(KEY, '{"v":1,"cleared":[9]}');
    else io.blocked = cause;
    const before = new Map(files);
    assert.equal(store.enableSaving(s), false);
    io.blocked = '';
    assert.equal(store.save(s), false);
    assert.equal(store.sessionOnly, true);
    assert.deepEqual(files, before);
  }
});

test('a restart protects unsaved clears, records, stamps and mastery but keeps the yard', () => {
  const { store, s, io } = fixture('{"v":1,"cleared":[1]}');
  io.blocked = KEY;
  s.grid = '1' + '0'.repeat(97);
  s.opt.fps = true;
  assert.equal(store.save(s), false);
  assert.equal(store.hasUnsavedCampaign(s), false);
  for (const edit of [
    () => s.cleared.push(2),
    () => s.book.runs['1/1/0'] = { best: 88, rescued: 2, medal: 2, contract: true },
    () => s.book.stamps['m5-scaffold-1'] = true,
    () => s.book.mastery.mags = 3,
  ]) {
    edit();
    assert.equal(store.save(s), false);
    assert.equal(store.hasUnsavedCampaign(s), true);
    io.blocked = '';
    assert.equal(store.save(s), true);
    assert.equal(store.hasUnsavedCampaign(s), false);
    io.blocked = KEY;
  }
  store.startTemporary(s);
  assert.equal(store.hasUnsavedCampaign(s), false);
  s.book.mastery.ton = 1;
  assert.equal(store.hasUnsavedCampaign(s), true);
});

test('earning stamps out of order does not make a saved campaign look unsaved', () => {
  const { store, io, s } = fixture();
  s.book.stamps['m10-wave-1'] = true;
  s.book.stamps['m5-scaffold-1'] = true;
  assert.ok(store.save(s));
  io.blocked = KEY;
  assert.equal(store.erase(s), false);
  assert.equal(store.hasUnsavedCampaign(s), false);
});
