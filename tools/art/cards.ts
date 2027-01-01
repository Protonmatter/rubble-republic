// Cut review sheets from the shipped atlas. Run from the repository root.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { Px } from './px.ts';
import { enemyFrame } from '../../src/client/theme.ts';
import { HEROES } from '../../src/content/heroes.ts';
import { ENEMIES } from '../../src/content/enemies.ts';

const out = process.argv[2];
if (!out) throw new Error('Usage: node tools/art/cards.ts <output-directory>');
const atlas = PNG.sync.read(readFileSync('assets/atlas.png'));
const index: Record<string, unknown> = JSON.parse(readFileSync('assets/atlas.json', 'utf8'));
const errors = new Set<string>();
const sheets: { name: string; image: Px; scale: number }[] = [];

// Check the actual requests as we compose the unscaled sheets in memory.
// Defer all filesystem changes until even the last region has been checked.
function get(sheet: string, key: string, cw = Infinity, ch = Infinity): Px | undefined {
  const region = index[key];
  if (!Array.isArray(region) || region.length !== 4 || !region.every(Number.isSafeInteger)) {
    errors.add(`${sheet}: ${key}: ${region === undefined ? 'missing' : 'expected [x, y, width, height] integers'}`);
    return;
  }
  const [x, y, w, h] = region;
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > atlas.width || y + h > atlas.height) {
    errors.add(`${sheet}: ${key}: invalid region [${region}] for ${atlas.width}x${atlas.height}`);
    return;
  }
  // Anything larger than its cell would draw over the neighbouring sprites.
  if (w > cw || h > ch) {
    errors.add(`${sheet}: ${key} exceeds its ${cw}x${ch} cell`);
    return;
  }
  const sprite = new Px(w, h);
  for (let row = 0; row < h; row++) {
    const start = ((y + row) * atlas.width + x) * 4;
    sprite.d.set(atlas.data.subarray(start, start + w * 4), row * w * 4);
  }
  return sprite;
}

function grid(name: string, keys: string[], cw: number, ch: number, scale: number, columns = keys.length, gap = 0) {
  const image = new Px(columns * (cw + gap) - gap, Math.ceil(keys.length / columns) * ch);
  keys.forEach((key, i) => {
    const p = get(name, key, cw, ch);
    if (!p) return;
    const x = (i % columns) * (cw + gap) + ((cw - p.w) >> 1);
    image.blit(p, x, (Math.floor(i / columns) + 1) * ch - p.h);
  });
  sheets.push({ name, image, scale });
}

const poses = [0, 2, 3, 5, 8, 10, 12, 13];
const foes = Object.keys(ENEMIES).filter(k => !ENEMIES[k].boss && k !== 'dummy');
const bosses = Object.keys(ENEMIES).filter(k => ENEMIES[k].boss);
grid('portraits', HEROES.map(h => `p/${h.id}`), 60, 60, 3);
grid('moves', HEROES.flatMap(h => poses.map(f => `h/${h.id}/${f}`)), 32, 32, 3, poses.length);
grid('guns', HEROES.map(h => `w/${h.weapon}`), 28, 14, 4, 1);
grid('foes', foes.map(k => enemyFrame(k, 5)), 48, 42, 3);
grid('bosses', bosses.map(k => `b/${k}/2`), 128, 120, 3);
grid('crates', ['flame', 'chain', 'bazooka', 'frost', 'laser', 'well', 'acid', 'buzz'].map(k => `w/${k}`), 30, 16, 4);
grid('powers', ['shield', 'ammo', 'life', 'overtime', 'jetpack', 'slowmo', 'mech'].map(k => `i/${k}`), 18, 18, 4);
grid('hats', ['cone', 'crown', 'pan', 'propeller', 'plant', 'halo'].map(k => `hat/${k}`), 18, 14, 4);
const logo = get('logo', 'logo');
if (logo) sheets.push({ name: 'logo', image: logo, scale: 2 });

const biomes = ['jungle', 'city', 'desert', 'ice', 'bio', 'hq'];
const mats = ['dirt', 'rock', 'brick'];
const ground = new Px(16 * 12, 48 * biomes.length);
biomes.forEach((biome, j) => {
  for (let i = 0; i < 12; i++) {
    for (let y = 0; y < 3; y++) {
      const tile = get('ground', `t/${biome}/${mats[i >> 2]}/${(i * 5 + y * 3) & 3}`, 16, 16);
      if (tile) ground.blit(tile, i * 16, j * 48 + y * 16);
    }
  }
  for (let i = 0; i < 8; i++) {
    const cap = get('ground', `t/${biome}/cap/${i & 3}`, 16, 16);
    if (cap) ground.blit(cap, i * 16, j * 48);
  }
});
sheets.push({ name: 'ground', image: ground, scale: 2 });
const materials = [
  'steel', 'bedrock', 'wood', 'crate', 'ladder', 'plank', 'ice', 'sand', 'glass', 'tnt',
  'spike', 'lava', 'acid', 'bounce', 'flesh', 'oil', 'door', 'grate', 'concrete',
];
grid('materials', materials.map(k => `t/${k}/0`), 16, 16, 3, materials.length, 4);

function up(p: Px, z: number): Px {
  const o = new Px(p.w * z, p.h * z);
  for (let j = 0; j < o.h; j++) {
    for (let i = 0; i < o.w; i++) {
      const s = (Math.floor(j / z) * p.w + Math.floor(i / z)) * 4;
      o.d.set(p.d.subarray(s, s + 4), (j * o.w + i) * 4);
    }
  }
  return o;
}

if (errors.size) {
  console.error('Invalid atlas references:\n' + [...errors].join('\n'));
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  for (const { name, image, scale } of sheets) writeFileSync(join(out, name + '.png'), up(image, scale).png());
  console.log(foes.join(' '));
  console.log(bosses.join(' '));
}
