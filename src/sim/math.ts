// Deterministic maths. See RR-0001 section 2: no implementation-approximated functions.
export const TS = 16;
export const EPS = 0.001;

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const approach = (v: number, to: number, by: number): number =>
  v < to ? Math.min(v + by, to) : Math.max(v - by, to);
export const len = (x: number, y: number): number => Math.sqrt(x * x + y * y);

// 1024 steps per turn. The table comes from a Taylor series, which uses only exact IEEE 754 basic operations.
export const TURN = 1024;
const SIN = new Float64Array(TURN);
for (let i = 0; i < TURN; i++) {
  let q = i % 512;
  if (q > 256) q = 512 - q;
  const x = (q / 512) * 3.141592653589793;
  let term = x, sum = x;
  for (let n = 1; n < 12; n++) { term = (-term * x * x) / ((2 * n) * (2 * n + 1)); sum += term; }
  SIN[i] = i < 512 ? sum : -sum;
}
export const isin = (a: number): number => SIN[((Math.floor(a) % TURN) + TURN) % TURN];
export const icos = (a: number): number => isin(a + 256);

export interface HasRng { rng: number }
/** mulberry32. Returns a float in [0, 1). */
export function rnd(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (s: HasRng, a: number, b: number): number => a + Math.floor(rnd(s) * (b - a + 1));
