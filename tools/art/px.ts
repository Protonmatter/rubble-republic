// Tiny pixel painter. Everything the game draws starts here. Seeded, so rebuilds are byte-identical.
import { PNG } from 'pngjs';
import { rnd } from '../../src/sim/math.ts';
export type RGBA = [number, number, number, number];
const cache = new Map<string, RGBA>();
export const hex = (c: string): RGBA => { let v = cache.get(c); if (!v) { if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const n = parseInt(c.slice(1, 7), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255, c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255]; cache.set(c, v); } return v; };
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export const mix = (a: string, b: string, t: number): string => { const x = hex(a), y = hex(b); return '#' + [0, 1, 2].map((i) => h2(x[i] + (y[i] - x[i]) * t)).join(''); };
export const dk = (c: string, t = 0.35): string => mix(c, '#140f24', t);
export const lt = (c: string, t = 0.3): string => mix(c, '#fff2d0', t);
export class Px {
  w: number; h: number; d: Uint8Array;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
  set(x: number, y: number, c: string): this { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this; const v = hex(c), i = (y * this.w + x) * 4; if (v[3] === 255) { this.d[i] = v[0]; this.d[i + 1] = v[1]; this.d[i + 2] = v[2]; this.d[i + 3] = 255; } else { const a = v[3] / 255, b = this.d[i + 3] / 255; for (let k = 0; k < 3; k++) this.d[i + k] = Math.round(v[k] * a + this.d[i + k] * (1 - a)); this.d[i + 3] = Math.round((a + b * (1 - a)) * 255); } return this; }
  clr(x: number, y: number): this { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4); return this; }
  a(x: number, y: number): number { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  get(x: number, y: number): string { const i = (y * this.w + x) * 4; return '#' + h2(this.d[i]) + h2(this.d[i + 1]) + h2(this.d[i + 2]); }
  rect(x: number, y: number, w: number, h: number, c: string): this { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** Rectangle with light from the upper left. */
  box(x: number, y: number, w: number, h: number, c: string, b = 0.28): this { this.rect(x, y, w, h, c).rect(x, y, w, 1, lt(c, b)).rect(x, y, 1, h, lt(c, b * 0.6)).rect(x, y + h - 1, w, 1, dk(c, b + 0.1)).rect(x + w - 1, y, 1, h, dk(c, b)); return this; }
  ell(cx: number, cy: number, rx: number, ry: number, c: string, shade = 0): this {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry, q = a * a + b * b;
      if (q <= 1) { const l = a * 0.6 + b * 0.8; this.set(x, y, shade ? (l > 0.45 ? dk(c, shade) : l < -0.5 ? lt(c, shade * 0.8) : c) : c); }
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string, t = 1): this { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), t, t, c); return this; }
  art(x: number, y: number, rows: string[], pal: Record<string, string>): this { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) this.set(x + i, y + j, c); } }); return this; }
  blit(s: Px, x: number, y: number, flip = false): this { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const k = (j * s.w + (flip ? s.w - 1 - i : i)) * 4; if (s.d[k + 3]) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) { const o = (Y * this.w + X) * 4; this.d[o] = s.d[k]; this.d[o + 1] = s.d[k + 1]; this.d[o + 2] = s.d[k + 2]; this.d[o + 3] = s.d[k + 3]; } } } return this; }
  outline(c = '#17111f'): this { const p: [number, number][] = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.a(x, y) && (this.a(x - 1, y) === 255 || this.a(x + 1, y) === 255 || this.a(x, y - 1) === 255 || this.a(x, y + 1) === 255)) p.push([x, y]); for (const [x, y] of p) this.set(x, y, c); return this; }
  tint(c: string, t: number): this { const v = hex(c); for (let i = 0; i < this.d.length; i += 4) if (this.d[i + 3]) for (let k = 0; k < 3; k++) this.d[i + k] = Math.round(this.d[i + k] + (v[k] - this.d[i + k]) * t); return this; }
  /** Scale2x (EPX): doubles size and keeps edges crisp. */
  x2(): Px {
    const o = new Px(this.w * 2, this.h * 2), g = (x: number, y: number) => { x = Math.max(0, Math.min(this.w - 1, x)); y = Math.max(0, Math.min(this.h - 1, y)); const i = (y * this.w + x) * 4; return ((this.d[i] << 24) | (this.d[i + 1] << 16) | (this.d[i + 2] << 8) | this.d[i + 3]) >>> 0; };
    const p = (x: number, y: number, v: number) => { const i = (y * o.w + x) * 4; o.d[i] = v >>> 24; o.d[i + 1] = (v >>> 16) & 255; o.d[i + 2] = (v >>> 8) & 255; o.d[i + 3] = v & 255; };
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const P = g(x, y), A = g(x, y - 1), B = g(x + 1, y), C = g(x - 1, y), D = g(x, y + 1); p(x * 2, y * 2, C === A && C !== D && A !== B ? A : P); p(x * 2 + 1, y * 2, A === B && A !== C && B !== D ? B : P); p(x * 2, y * 2 + 1, D === C && D !== B && C !== A ? C : P); p(x * 2 + 1, y * 2 + 1, B === D && B !== A && D !== C ? D : P); }
    return o;
  }
  png(): Buffer { const p = new PNG({ width: this.w, height: this.h }); p.data = Buffer.from(this.d); return PNG.sync.write(p, { deflateLevel: 9 }); }
}
export const rng = (seed: number): (() => number) => { const s = { rng: seed | 0 }; return () => rnd(s); };
/** Smooth value noise that repeats every `per` units. */
export function loopNoise(seed: number, per: number): (x: number) => number { const r = rng(seed), v = Array.from({ length: per }, () => r()); return (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), a = v[((i % per) + per) % per], b = v[(((i + 1) % per) + per) % per]; return a + (b - a) * s; }; }
