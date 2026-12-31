// One-time import of the twelve original ChatGPT Images exports. The checked-in
// WebP sheets and transparent parts.png are sufficient for every normal rebuild.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { plates } from '../../src/client/field-guide.ts';
import { Px } from './px.ts';

const directory = process.argv[2];
if (!directory) throw Error('Usage: node tools/art/press.ts path-to-originals');
const source = (name: string) => join(directory, name + '.png');
for (const [name, size] of [
  ...plates.map((_, i) => ['sheet' + i, '1152x768']),
  ['land0', '864x1152'],
  ['land1', '864x1152'],
])
  execFileSync('convert', [source(name), '-resize', size, '-quality', '82', 'assets/' + name + '.webp']);

// Locate opaque islands rather than cutting at exact thirds (rotors, hair,
// and tentacles can cross a cell edge). Ignore subpixel antialiasing residue.
function components(name: string) {
  const { width: w, height: h, data } = PNG.sync.read(readFileSync(source(name)));
  const labels = new Int32Array(w * h),
    queue = new Int32Array(w * h);
  const boxes: { l: number; t: number; r: number; b: number; label: number }[] = [];
  let next = 0;
  for (let i = 0; i < w * h; i++) {
    if (labels[i] || data[i * 4 + 3] < 128) continue;
    const label = ++next;
    let l = w,
      r = 0,
      t = h,
      b = 0,
      count = 1;
    queue[0] = i;
    labels[i] = label;
    for (let k = 0; k < count; k++) {
      const n = queue[k],
        x = n % w,
        y = Math.floor(n / w);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
      for (const j of [n - 1, n + 1, n - w, n + w]) {
        if (j < 0 || j >= labels.length || labels[j] || data[j * 4 + 3] < 128) continue;
        labels[j] = label;
        queue[count++] = j;
      }
    }
    if (count > 5000) boxes.push({ l, t, r, b, label });
  }
  const cell = ({ l, r, t, b }: (typeof boxes)[number]) =>
    Math.floor(((l + r) * 1.5) / w) + 3 * Math.floor((t + b) / h);
  boxes.sort((a, b) => cell(a) - cell(b));
  if (boxes.length !== 6 || boxes.some((box, i) => cell(box) !== i))
    throw Error('Review sprite separation for ' + name);
  return boxes.map(({ l, r, t, b, label }) => {
    const p = new Px(r - l + 1, b - t + 1);
    for (let y = t; y <= b; y++)
      for (let x = l; x <= r; x++) {
        const n = y * w + x;
        if (labels[n] === label)
          p.d.set([data[4 * n], data[4 * n + 1], data[4 * n + 2], 255], ((y - t) * p.w + x - l) * 4);
      }
    return p;
  });
}

// Masters are 128px cells. Preserve the native outline, not dark RGB values
// outside the alpha mask. Runtime poses are built from these parts by npm run art.
const parts = new Px(6 * 128, plates.length * 128);
for (let i = 0; i < plates.length; i++) {
  components(i < 3 ? 'heads' + i : 'boss' + (i - 3)).forEach((p, k) => {
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const u = Math.floor(((x + 0.5) * p.w) / 128),
          v = Math.floor(((y + 0.5) * p.h) / 128);
        if (p.a(u, v)) parts.set(k * 128 + x, i * 128 + y, p.get(u, v));
      }
  });
}
writeFileSync(new URL('parts.png', import.meta.url), parts.png());
