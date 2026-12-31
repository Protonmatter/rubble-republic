import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { HEROES, START_HEROES } from '../src/content/heroes.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { SCENES } from '../src/content/story.ts';
import {
  biographies,
  bosses,
  encounters,
  intel,
  plates,
  portraits,
  wearingNightShift,
} from '../src/client/field-guide.ts';
import { gallery, collection, poster } from '../src/client/gallery.ts';
import { readProfile } from '../src/client/profile.ts';
import { exportSave, parseSave } from '../src/client/storage.ts';
import { loadMission, newGame } from '../src/sim/step.ts';
import { FRAMES } from '../tools/art/people.ts';
import { machine } from '../tools/art/rig.ts';

const art = (file: string) => readFileSync(new URL('../assets/' + file, import.meta.url));
const atlas = PNG.sync.read(art('atlas.png'));
const regions: Record<string, number[]> = JSON.parse(art('atlas.json').toString());
function pixels(key: string, w: number, h: number) {
  assert.ok(regions[key], key);
  const [x, y, width, height] = regions[key];
  assert.deepEqual([width, height], [w, h], key);
  assert.ok(x > 0 && y > 0 && x + w < atlas.width && y + h < atlas.height, key);
  const rows = [];
  for (let j = 0; j < h; j++) {
    const start = 4 * ((y + j) * atlas.width + x);
    rows.push(atlas.data.subarray(start, start + w * 4));
  }
  const bytes = Buffer.concat(rows);
  const alpha = bytes.filter((_, i) => i % 4 === 3);
  assert.ok(alpha.includes(0) && alpha.includes(255), key);
  return bytes;
}
test('each crew member, boss and radio has one cell in the portrait atlas', () => {
  const ids = [...HEROES.map((h) => h.id), ...Object.keys(ENEMIES).filter((id) => ENEMIES[id].boss), 'radio'];
  assert.equal(ids.length, 32);
  assert.equal(portraits.size, ids.length);
  assert.deepEqual(new Set(ids), new Set(portraits.keys()));
  for (const [index, list] of plates.entries()) {
    assert.equal(list.length, index===5?2:6);
    assert.equal(art('sheet' + index + '.webp').toString('ascii', 8, 12), 'WEBP');
  }
  for (const i of [0, 1]) assert.equal(art('land' + i + '.webp').toString('ascii', 8, 12), 'WEBP');
  for (const scene of Object.values(SCENES))
    for (const { w } of scene.lines) if (w) assert.ok(portraits.has(w), w);
});
test('each campaign boss has the right warning and briefing, including both HR units', () => {
  const state = newGame(23);
  for (let m = 1; m <= 48; m++) {
    loadMission(state, m);
    const foes = state.ents.filter((e) => ENEMIES[e.k].boss).map((e) => e.k);
    assert.deepEqual(foes.sort(), [...(encounters[m] ?? [])].sort(), 'site ' + m);
    if (!foes.length) continue;
    assert.ok(SCENES['pre' + m]?.lines.length >= 2);
    for (const id of foes) assert.ok(intel[id] && ENEMIES[id].intro);
  }
});
test('all 18 rigs have unique portraits and day and night versions of all 19 poses', () => {
  const faces = new Set();
  assert.equal(FRAMES.length, 19);
  for (const { id } of HEROES) {
    assert.ok(biographies[id]);
    faces.add(pixels('p/' + id, 60, 60).toString('base64'));
    for (let i = 0; i < FRAMES.length; i++) {
      const key = id + '/' + i;
      const day = pixels('h/' + key, 32, 32),
        night = pixels('night/' + key, 32, 32);
      assert.ok(!day.equals(night), key);
      // The change of jacket cannot change the feet or head registration.
      for (const row of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 30, 31])
        for (let x = 0; x < 32; x++)
          assert.equal(day[(row * 32 + x) * 4 + 3], night[(row * 32 + x) * 4 + 3], key);
    }
  }
  assert.equal(faces.size, 18);
});
test('boss plates match the shipped atlas and all four poses are distinct', () => {
  for (const { id } of bosses) {
    pixels('pin/' + id, 56, 52);
    const frames = new Set();
    for (let n = 0; n < 4; n++) {
      const buf = pixels('b/' + id + '/' + n, 128, 120);
      assert.ok(buf.equals(machine(id, n).d), id);
      frames.add(buf.toString('base64'));
    }
    assert.equal(frames.size, 4, id);
  }
});
test('Harbormaster raises the load without moving its tracks', () => {
  const a = machine('harbor', 0),
    b = machine('harbor', 2);
  assert.deepEqual(a.d.slice(92 * 128 * 4), b.d.slice(92 * 128 * 4));
  assert.ok(a.a(100, 78) && !b.a(100, 78));
});
test('the guide previews locked kits without deploying them or collecting their prints', () => {
  const s = readProfile(null);
  assert.deepEqual(
    collection(s).map((q) => q.id),
    START_HEROES,
  );
  assert.doesNotMatch(gallery(s, 'etta'), /choose-kit/);
  assert.doesNotMatch(poster(s, 'dread'), /data-print="dread"/);
  s.cleared = [30];
  assert.ok(collection(s).some((q) => q.id === 'hrone'));
  assert.ok(collection(s).some((q) => q.id === 'hrtwo'));
  s.cleared = Array.from({ length: 40 }, (_, i) => i + 1);
  assert.equal(collection(s).length, 29);
  assert.match(gallery(s, 'etta'), /choose-kit/);
});
test('outfit selection round trips, requires mastery, and ignores unknown or duplicate entries', () => {
  const s = readProfile({
    v: 1,
    cleared: [],
    book: { mastery: { mags: 3, sparks: 2 }, uniforms: ['mags', 'unknown', 'mags', 'sparks'] },
  });
  const restored = parseSave(exportSave(s));
  assert.deepEqual(restored.book.uniforms, ['mags']);
  assert.ok(wearingNightShift(restored.book, 'mags'));
  assert.ok(!wearingNightShift(restored.book, 'sparks'));
  assert.ok(!wearingNightShift(readProfile(null).book, 'mags'));
});
