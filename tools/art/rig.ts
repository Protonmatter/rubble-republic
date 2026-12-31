import {railMachine,railPin} from "./rail.ts";
// Art director's registration sheet. World origin is the centre of the collision
// body at its feet, not the centre of the visible arm, rotor or wrecking ball.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { portraits } from '../../src/client/field-guide.ts';
import { Px, mix } from './px.ts';

const master = PNG.sync.read(readFileSync(new URL('parts.png', import.meta.url)));
export function part(id: string, w: number, h: number) {
  if(id==='baron'||id==='turnstile')return railPin(id,w,h)
  const tile = portraits.get(id);
  if (tile === undefined) throw Error('No sprite part for ' + id);
  const sx = (tile % 6) * 128,
    sy = Math.floor(tile / 6) * 128;
  const p = new Px(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = sx + Math.floor(((x + 0.5) * 128) / w),
        v = sy + Math.floor(((y + 0.5) * 128) / h);
      const i = (v * master.width + u) * 4;
      p.d.set(master.data.subarray(i, i + 4), 4 * (y * w + x));
    }
  return p;
}

// Registration: left, width, height, and the location of the attack tell on the
// original 128px cell. Maintain the game's 128 x 120 frame and y=118 baseline.
export const mounts: Record<string, [number, number, number, number, number]> = {
  crusher: [32, 91, 65, 63, 54],
  rainmaker: [9, 104, 50, 101, 65],
  auditor: [41, 46, 74, 99, 68],
  frostbite: [26, 93, 66, 116, 50],
  mother: [18, 92, 70, 80, 72],
  monolith: [34, 60, 99, 90, 38],
  hrone: [42, 56, 49, 116, 60],
  hrtwo: [30, 68, 39, 80, 80],
  slate: [29, 86, 76, 116, 66],
  harbor: [32, 79, 87, 69, 71],
  dread: [12, 104, 79, 69, 45],
  turnstile:[31,65,62,81,54],baron:[15,94,58,99,55],
};

export function machine(id: string, frame: number) {
  if(id==='baron'||id==='turnstile')return railMachine(id,frame)
  const [left, w, h, eyeX, eyeY] = mounts[id],
    top = 118 - h;
  const hot = frame >= 2,
    step = frame & 1,
    stage = new Px(128, 120),
    body = part(id, w, h);
  // Parts are masked in coordinates of each source cell. Move articulated
  // pieces independently, in whole pixels. Draw foreground pieces last.
  const front = new Px(128, 120);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!body.a(x, y)) continue;
      let dx = 0,
        dy = 0,
        layer = stage;
      const u = ((x + 0.5) * 128) / w,
        v = ((y + 0.5) * 128) / h;
      let ink = body.get(x, y);
      switch (id) {
        case 'harbor':
          if (u > 94 && v > 12 && v < 85) {
            dy = v > 57 ? (hot ? -19 : -step * 3) : 0;
            layer = front;
          }
          if (u > 54 && u < 81 && v > 68 && v < 74 && hot) ink = '#ff4b26';
          break;
        case 'crusher':
          if (u > 87 && v > 33) {
            dy = hot ? -9 : -step * 2;
            layer = front;
          } else if (v > 101 && v < 119 && u > 7 && u < 78) dx = step;
          break;
        case 'rainmaker':
          if (v < 25) {
            dx = step ? (u < 73 ? 12 : -8) : 0;
            layer = front;
          }
          if (v > 42 && v < 85 && u > 43 && u < 72) dx = hot ? 3 : 0;
          dy = -step;
          break;
        case 'auditor':
          if (v < 54) {
            dx = step ? 1 : -1;
            dy = hot ? -3 : 0;
          } else if (v < 89) dx = step ? -2 : 1;
          break;
        case 'mother':
          if (v < 35) dy = hot ? -3 : -step;
          if (v < 92 && (u < 36 || u > 100)) dx = (u < 36 ? -1 : 1) * (hot ? 4 : step * 2);
          break;
        case 'frostbite':
        case 'hrone':
        case 'slate':
          if (v > 86) dy = (u < 62 ? step : 1 - step) * -2;
          else if (u > 91 && v > 30) {
            dx = hot ? -4 : 0;
            layer = front;
          } else if (v < 60) dy = -step;
          break;
        case 'hrtwo':
          if (v < 19 && (u < 48 || u > 80)) dx = step ? (u % 64 < 30 ? 5 : -5) : 0;
          dy = -step * 2;
          break;
        case 'dread':
          if (v > 111) dy = step ? -3 : 0;
          if (v > 36 && v < 72 && u > 80) {
            dx = hot ? -5 : 0;
            layer = front;
          }
          break;
        case 'monolith':
          if (v > 89 && v < 115 && u > 60 && u < 102 && step) ink = mix(ink, '#ff4228', 0.36);
          dy = -step;
          break;
      }
      if (hot && Math.hypot(u - eyeX, v - eyeY) < 10) ink = mix(ink, '#ff5427', 0.62);
      layer.set(x + left + dx, y + top + dy, ink);
    }
  stage.blit(front, 0, 0);
  if (hot) {
    const x = Math.round(left + (eyeX * w) / 128),
      y = Math.round(top + (eyeY * h) / 128) - step;
    stage.ell(x, y, step ? 4 : 3, 3, '#ff5324').rect(x - 2, y - 1, 5, 2, '#fff8d1');
    // Readable even without colour or bloom.
    for (const d of [-1, 0, 1])
      stage.line(64 + d * 6, top - 5, 64 + d * 10, top - 10 - step * 2, '#ffe152', 2);
  }
  return stage.outline();
}
