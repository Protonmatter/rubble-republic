import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { enemyFrame } from '../src/client/theme.ts';
import { FOE_LOOK } from '../tools/art/people.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { HEROES } from '../src/content/heroes.ts';

const script = resolve('tools/art/cards.ts');
const run = (out: string, cwd = process.cwd()) =>
  spawnSync(process.execPath, [script, out], { cwd, encoding: 'utf8' });
const index = (): Record<string, number[]> => JSON.parse(readFileSync('assets/atlas.json', 'utf8'));
const foes = Object.keys(ENEMIES).filter(id => !ENEMIES[id].boss && id !== 'dummy');
const bosses = Object.keys(ENEMIES).filter(id => ENEMIES[id].boss);
const aliases = new Map([['fare', 'shield'], ['pointsman', 'watchman'], ['patcher', 'welder']]);

test('all atlas rectangles fit the PNG and every enemy pose resolves to its intended sprite', () => {
  const regions = index();
  const atlas = PNG.sync.read(readFileSync('assets/atlas.png'));
  for (const [key, rect] of Object.entries(regions)) {
    assert.ok(Array.isArray(rect) && rect.length === 4 && rect.every(Number.isSafeInteger), key);
    const [x, y, w, h] = rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= atlas.width && y + h <= atlas.height, key);
  }
  for (const id of [...foes, 'dummy']) {
    const sprite = aliases.get(id) ?? id;
    const count = Object.hasOwn(FOE_LOOK, sprite) ? 8 : 6;
    for (let frame = 0; frame < count; frame++) {
      const key = enemyFrame(id, frame);
      assert.equal(key, `e/${sprite}/${frame}`);
      assert.ok(regions[key], key);
    }
  }
  for (const id of bosses) {
    for (let frame = 0; frame < 4; frame++) assert.ok(regions[`b/${id}/${frame}`], id);
  }
});

test('review sheets keep every roster slot and use the runtime art at the requested pose', t => {
  const out = mkdtempSync(join(tmpdir(), 'rr-cards-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const result = run(out);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/), [foes.join(' '), bosses.join(' ')]);
  const count = HEROES.length;
  const dimensions = {
    portraits: [180 * count, 180], moves: [768, 96 * count], guns: [112, 56 * count],
    foes: [144 * foes.length, 126], bosses: [384 * bosses.length, 360],
    crates: [960, 64], powers: [504, 72], hats: [432, 56], logo: [660, 232],
    ground: [384, 576], materials: [1128, 48],
  };
  assert.deepEqual(readdirSync(out).sort(), Object.keys(dimensions).map(name => name + '.png').sort());
  const atlas = PNG.sync.read(readFileSync('assets/atlas.png'));
  const regions = index();
  for (const [name, size] of Object.entries(dimensions)) {
    const png = PNG.sync.read(readFileSync(join(out, name + '.png')));
    assert.deepEqual([png.width, png.height], size, name);
    assert.ok(png.data.some((v, i) => i % 4 === 3 && v > 0), name);
    if (name !== 'foes' && name !== 'bosses') continue;
    const ids = name === 'foes' ? foes : bosses;
    const cell = png.width / ids.length;
    ids.forEach((id, slot) => {
      const key = name === 'foes' ? `e/${aliases.get(id) ?? id}/5` : `b/${id}/2`;
      const [x, y, w, h] = regions[key];
      const left = Math.floor((cell / 3 - w) / 2);
      const top = png.height / 3 - h;
      // Check the full cell independently of the exporter's blit and scaling code.
      for (let j = 0; j < png.height; j++) {
        const dy = Math.floor(j / 3) - top;
        for (let i = 0; i < cell; i++) {
          const dx = Math.floor(i / 3) - left;
          const expected = dx < 0 || dx >= w || dy < 0 ? 0 : atlas.data.readUInt32LE(4 * ((y + dy) * atlas.width + x + dx));
          const actual = png.data.readUInt32LE(4 * (j * png.width + slot * cell + i));
          if (actual !== expected) assert.fail(`${id} (${key}) differs at ${i},${j}`);
        }
      }
    });
  }
});

test('broken atlas references across sheets are reported together before any writes', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'rr-bad-atlas-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'assets'));
  copyFileSync('assets/atlas.png', join(cwd, 'assets/atlas.png'));
  const regions = index();
  delete regions['e/watchman/5'];
  regions['b/turnstile/2'] = [0, -1, 128, 120];
  regions['hat/halo'] = [1, 2, 3];
  regions.logo = [1, 2, 0, 4];
  regions['t/jungle/cap/0'] = [1.5, 2, 16, 10];
  regions['t/concrete/0'] = [1020, 1, 16, 16];
  writeFileSync(join(cwd, 'assets/atlas.json'), JSON.stringify(regions));
  const out = join(cwd, 'cards');
  mkdirSync(out);
  writeFileSync(join(out, 'portraits.png'), 'previous');
  const result = run(out, cwd);
  assert.equal(result.status, 1);
  for (const [sheet, key] of [
    ['foes', 'e/watchman/5'], ['bosses', 'b/turnstile/2'], ['hats', 'hat/halo'],
    ['logo', 'logo'], ['ground', 't/jungle/cap/0'], ['materials', 't/concrete/0'],
  ]) assert.match(result.stderr, new RegExp(sheet + '.*' + key));
  assert.deepEqual(readdirSync(out), ['portraits.png']);
  assert.equal(readFileSync(join(out, 'portraits.png'), 'utf8'), 'previous');
});

test('sprites too large for their review cell are reported before any writes', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'rr-big-sprite-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'assets'));
  copyFileSync('assets/atlas.png', join(cwd, 'assets/atlas.png'));
  const out = join(cwd, 'cards');
  mkdirSync(out);
  writeFileSync(join(out, 'ground.png'), 'previous');
  // All of these lie inside the atlas, so only the cell they are drawn in rules them out.
  for (const [sheet, key, w, h] of [
    ['ground', 't/city/cap/0', 32, 10], ['ground', 't/city/cap/3', 16, 17],
    ['ground', 't/hq/brick/0', 17, 16], ['ground', 't/jungle/dirt/0', 16, 32],
    ['materials', 't/steel/0', 17, 16], ['foes', 'e/shield/5', 49, 32],
  ] as const) {
    const regions = index();
    regions[key] = [0, 0, w, h];
    writeFileSync(join(cwd, 'assets/atlas.json'), JSON.stringify(regions));
    const result = run(out, cwd);
    assert.equal(result.status, 1, key);
    assert.match(result.stderr, new RegExp(`${sheet}: ${key} exceeds its `));
    assert.deepEqual(readdirSync(out), ['ground.png'], key);
    assert.equal(readFileSync(join(out, 'ground.png'), 'utf8'), 'previous', key);
  }
});
