// Level construction kit. Coordinates are tiles. Missions compose these pieces by hand.
import { rnd, type HasRng } from './math.ts';
import { MATS, T } from './tiles.ts';
import type { Mods, Wave } from './state.ts';

export interface EntSpec { k: string; x: number; y: number; f: number; mark?: boolean }
export interface PropSpec { mastBase?: number; k: string; x: number; y: number; n?: number; w?: number; h?: number; s?: string; hp?: number; t?: number; vx?: number }
export interface PlatSpec { x: number; y: number; w: number; bx: number; by: number; spd: number; k: string }
export interface Chaser { k: string; d: 'up' | 'right' | 'left'; at: number; v: number }

const STAFF = new Set(['guard', 'lobber', 'bomber', 'shield', 'sniper', 'medic', 'wrecker', 'retiree', 'flamer', 'yeti', 'skier', 'cloaker', 'consultant', 'enforcer', 'exo', 'landlord', 'spitter']);

export class Builder implements HasRng {
  rng: number; W: number; H: number; t: Uint8Array; bg: Uint8Array;
  ents: EntSpec[] = []; props: PropSpec[] = []; plats: PlatSpec[] = []; waves: Wave[] = [];
  start = { x: 4, y: 10 }; exit = { x: 10, y: 10 };
  goal = 'plant'; need = 1; chaser: Chaser | null = null; after: Chaser | null = null;
  mods: Mods = { grav: 1, dark: false, wind: 0, ice: false, weather: '' };
  main: number = T.DIRT; sub: number = T.ROCK;
  constructor(W: number, H: number, seed: number) { this.W = W; this.H = H; this.rng = seed; this.t = new Uint8Array(W * H); this.bg = new Uint8Array(W * H); }

  get(x: number, y: number): number { return x < 0 || x >= this.W || y < 0 || y >= this.H ? T.BEDROCK : this.t[y * this.W + x]; }
  set(x: number, y: number, k: number): this { if (x >= 0 && x < this.W && y >= 0 && y < this.H) this.t[y * this.W + x] = k; return this; }
  back(x: number, y: number, w: number, h: number, k: number): this { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < this.W && j >= 0 && j < this.H) this.bg[j * this.W + i] = k; return this; }
  rect(x: number, y: number, w: number, h: number, k: number): this { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, k); return this; }
  clear(x: number, y: number, w: number, h: number): this { return this.rect(x, y, w, h, T.AIR); }
  /** First solid row at or below y. */
  top(x: number, from = 0): number { let y = from; while (y < this.H && !MATS[this.get(x, y)].solid && this.get(x, y) !== T.PLANK) y++; return y; }

  /** Ground whose surface follows straight lines between [x, y] points, with rock below and bedrock at the base. */
  land(pts: [number, number][], opt: { mat?: number; sub?: number; depth?: number; floor?: number; rough?: number } = {}): this {
    const mat = opt.mat ?? this.main, sub = opt.sub ?? this.sub, depth = opt.depth ?? 5, floor = opt.floor ?? this.H;
    for (let n = 0; n < pts.length - 1; n++) {
      const [ax, ay] = pts[n], [bx, by] = pts[n + 1];
      for (let x = ax; x < bx; x++) {
        const y0 = Math.round(ay + ((by - ay) * (x - ax)) / Math.max(1, bx - ax));
        for (let y = y0; y < floor; y++) this.set(x, y, y - y0 >= depth + Math.floor(rnd(this) * 3) ? sub : opt.rough && y > y0 + 1 && rnd(this) < opt.rough ? sub : mat);
      }
    }
    return this.base();
  }
  base(rows = 2): this { for (let x = 0; x < this.W; x++) for (let y = this.H - rows; y < this.H; y++) if (this.get(x, y)) this.set(x, y, T.BEDROCK); return this; }
  /** Removes everything in a column range down to the void. */
  pit(x: number, w: number, y = 0): this { return this.clear(x, y, w, this.H - y); }
  /** Carves an ellipse and leaves a back wall. */
  cave(cx: number, cy: number, rx: number, ry: number, wall = 1): this {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x - cx) / rx, b = (y - cy) / ry;
      if (a * a + b * b <= 1 && this.get(x, y) !== T.BEDROCK && x > 0 && x < this.W - 1) { this.set(x, y, T.AIR); this.back(x, y, 1, 1, wall); }
    }
    return this;
  }
  tunnel(x0: number, y0: number, x1: number, y1: number, h = 3, wall = 1): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); for (let j = 0; j < h; j++) for (let d = 0; d < 2; d++) if (this.get(x + d, y - j) !== T.BEDROCK) { this.set(x + d, y - j, T.AIR); this.back(x + d, y - j, 1, 1, wall); } }
    return this;
  }
  vein(k: number, n: number, x: number, y: number, w: number, h: number, r = 2): this {
    for (let i = 0; i < n; i++) { const cx = x + rnd(this) * w, cy = y + rnd(this) * h; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r * (0.4 + rnd(this) * 0.7)) { const X = Math.floor(cx + a), Y = Math.floor(cy + b), g = this.get(X, Y); if (g === this.main || g === this.sub) this.set(X, Y, k); } }
    return this;
  }
  ladder(x: number, y0: number, y1: number): this { for (let y = y0; y <= y1; y++) this.set(x, y, T.LADDER); return this; }
  plank(x: number, y: number, w: number): this { for (let i = 0; i < w; i++) if (!this.get(x + i, y)) this.set(x + i, y, T.PLANK); return this; }

  /** Multi-storey building standing on row g. floors counts storeys, each 4 rows high. */
  house(x: number, g: number, w: number, floors: number, o: { wall?: number; floor?: number; win?: boolean; roof?: boolean; bg?: number; foe?: string[]; doors?: boolean } = {}): this {
    const wall = o.wall ?? T.BRICK, fl = o.floor ?? T.WOOD, top = g - floors * 4;
    this.clear(x, top - 1, w, floors * 4 + 1).back(x + 1, top, w - 2, floors * 4, o.bg ?? 2);
    this.rect(x, top - 1, w, 1, o.roof === false ? fl : wall);
    for (let f = 0; f < floors; f++) {
      const y = g - f * 4; // Row just below this storey's floor space.
      this.rect(x, y - 4, 1, 4, wall).rect(x + w - 1, y - 4, 1, 4, wall);
      if (f > 0) this.rect(x + 1, y, w - 2, 1, fl);
      if (o.win !== false) { this.rect(x, y - 3, 1, 2, T.GLASS).rect(x + w - 1, y - 3, 1, 2, T.GLASS); }
      if (f === 0 && o.doors !== false) { this.clear(x, y - 3, 1, 3).clear(x + w - 1, y - 3, 1, 3); }
      const lx = f % 2 ? x + 2 : x + w - 3;
      if (f < floors - 1) { this.ladder(lx, y - 4, y - 1); }
      const foe = o.foe?.[f];
      if (foe) this.foe(foe, x + (w >> 1), y);
    }
    return this;
  }
  /** Wooden watchtower on two legs. Shooting a leg brings it down. */
  tower(x: number, g: number, h: number, foe = '', w = 5, mat: number = T.WOOD): this {
    this.rect(x, g - h, 1, h, mat).rect(x + w - 1, g - h, 1, h, mat).rect(x - 1, g - h - 1, w + 2, 1, mat);
    for (let y = g - h + 3; y < g - 1; y += 4) this.rect(x, y, w, 1, mat);
    this.back(x, g - h, w, h, 5);
    this.rect(x - 1, g - h - 5, w + 2, 1, mat).set(x - 1, g - h - 4, mat).set(x + w, g - h - 4, mat).set(x - 1, g - h - 3, mat).set(x + w, g - h - 3, mat).set(x - 1, g - h - 2, mat).set(x + w, g - h - 2, mat);
    if (foe) this.foe(foe, x + (w >> 1), g - h - 1);
    return this;
  }
  bunker(x: number, g: number, w: number, foes: string[] = [], mat: number = T.CONCRETE, h = 4): this {
    this.clear(x, g - h, w, h).rect(x, g - h - 1, w, 1, mat).rect(x, g - h, 1, h - 3, mat).rect(x + w - 1, g - h, 1, h - 3, mat).rect(x, g, w, 1, mat).back(x, g - h, w, h, 3);
    foes.forEach((f, i) => this.foe(f, x + 2 + Math.floor(((w - 4) * (i + 0.5)) / foes.length), g));
    return this;
  }
  /** Plank bridge hung between two banks. */
  bridge(x0: number, x1: number, y: number, sag = 1): this { for (let x = x0; x < x1; x++) { const q = (x - x0) / (x1 - x0), d = Math.round(sag * 4 * q * (1 - q)); this.set(x, y + d, T.PLANK); if (x > x0) { const p = (x - 1 - x0) / (x1 - x0), e = Math.round(sag * 4 * p * (1 - p)); if (e !== d) this.set(x, y + Math.min(d, e), T.PLANK).set(x, y + Math.max(d, e), T.PLANK); } } return this; }

  /* ---------- Things made to come down ---------- */
  /** Lattice crane. The arm points towards sign(arm) and holds a load that hangs gap rows above row g. */
  crane(x: number, g: number, h: number, arm: number, gap = 6, s = '', mat: number = T.GRATE): this {
    const d = Math.sign(arm), y = g - h;
    this.rect(x, y, 1, h, mat).rect(d > 0 ? x - 2 : x + arm, y, Math.abs(arm) + 3, 1, mat).rect(d > 0 ? x - 2 : x + 1, y + 1, 2, 1, T.CONCRETE).set(x, y - 1, mat);
    return this.load(x + arm, g - gap, s, (g - 1) * this.W + x);
  }
  /** Crate on a rope. Its rope runs up to the first solid tile above. y is the row under the crate. */
  load(x: number, y: number, s = '', mastBase?: number): this {
    let c = y - 3; while (c > 0 && !MATS[this.get(x, c)].solid) c--;
    return this.prop('load', x, y, { s, mastBase, t: Math.max(4, (y - c - 1) * 16 - 24) });
  }
  /** Brick chimney, three wide. Take out two bricks and it goes over. */
  chimney(x: number, g: number, h: number, mat: number = T.BRICK): this { return this.rect(x, g - h, 3, h, mat).rect(x - 1, g - h, 5, 1, mat); }
  /** Open scaffold with a deck every four rows. Two thin legs hold all of it. */
  scaffold(x: number, g: number, floors: number, foes: string[] = [], w = 5, mat: number = T.WOOD): this {
    const h = floors * 4;
    this.rect(x, g - h, 1, h, mat).rect(x + w - 1, g - h, 1, h, mat).back(x, g - h, w, h, 5);
    for (let f = 1; f <= floors; f++) { this.rect(x, g - f * 4, w, 1, mat); if (foes[f - 1]) this.foe(foes[f - 1], x + (w >> 1), g - f * 4); }
    return this;
  }
  /** Free-standing pillars in a row, close enough to knock each other down. */
  columns(xs: number[], g: number, h: number, mat: number = T.BRICK): this { for (const x of xs) this.rect(x, g - h, 2, h, mat).rect(x - 1, g - h - 1, 4, 1, mat); return this; }
  /** A tower that carries something the crew must bring down. */
  billboard(x: number, g: number, h: number, foe = '', w = 5): this { return this.tower(x, g, h, foe, w).prop('target', x + (w >> 1), g - h - 5, { s: 'board', hp: 14 }); }
  tank(x: number, y?: number): this { return this.prop('tank', x, y); }
  tanks(xs: number[], y?: number): this { for (const x of xs) this.prop('tank', x, y); return this; }
  pipes(x: number, y?: number): this { return this.prop('roller', x, y); }
  /** The person a hunt mission is about. */
  boss(k: string, x: number, y = this.top(x), f = -1): this { this.ents.push({ k, x, y, f, mark: true }); return this; }
  /** Fills the space around armed staff with temps, who are weak, many and easily upset. Runs last, so earlier numbering stays put. */
  crowd(per: number, porters = false): this {
    const at = new Set(this.ents.map((e) => `${e.x},${e.y}`)); let n = 0, extra = 0;
    for (const e of this.ents.slice()) {
      if (!STAFF.has(e.k) || Math.abs(e.x - this.start.x) < 13) continue;
      extra += per;
      for (const d of [2, -2, 3, -3, 5, -5, 6, -6, 4, -4, 7, -7]) {
        if (extra < 1 || this.ents.length > 62) break;
        const x = e.x + d, y = e.y, open = (i: number) => !this.get(i, y - 1) && !this.get(i, y - 2), floor = MATS[this.get(x, y)];
        let clear = x > 2 && x < this.W - 2 && (floor.solid || floor.oneway) && !MATS[this.get(x, y)].falls && !at.has(`${x},${y}`);
        for (let i = Math.min(x, e.x); i <= Math.max(x, e.x) && clear; i++) clear = open(i);
        if (!clear || this.props.some((o) => o.y === y && Math.abs(o.x - x) < 2) || Math.abs(x - this.start.x) < 13) continue;
        extra--; at.add(`${x},${y}`); this.ents.push({ k: porters && ++n % 6 === 0 ? 'porter' : 'temp', x, y, f: d > 0 ? 1 : -1 });
      }
    }
    return this;
  }

  /** y is the row the thing stands on. If omitted, uses the surface at x. */
  foe(k: string, x: number, y = this.top(x), f = -1): this { this.ents.push({ k, x, y, f }); return this; }
  foes(k: string, xs: number[]): this { for (const x of xs) this.foe(k, x); return this; }
  prop(k: string, x: number, y = this.top(x), o: Partial<PropSpec> = {}): this { this.props.push({ k, x, y, ...o }); return this; }
  cap(x: number, y?: number): this { return this.prop('cap', x, y); }
  /** Captive in a small cage building. */
  cage(x: number, y = this.top(x), mat: number = T.WOOD): this { this.clear(x - 1, y - 3, 3, 3).rect(x - 2, y - 4, 5, 1, mat).rect(x - 2, y - 3, 1, 3, mat).rect(x + 2, y - 3, 1, 3, mat).back(x - 1, y - 3, 3, 3, 4); return this.cap(x, y); }
  cp(x: number, y?: number): this { return this.prop('cp', x, y); }
  sign(x: number, s: string, y?: number): this { return this.prop('sign', x, y, { s }); }
  crate(x: number, s = '', y?: number): this { return this.prop('crate', x, y, { s }); }
  barrels(xs: number[], y?: number): this { for (const x of xs) this.prop('barrel', x, y); return this; }
  spire(x: number, y?: number): this { this.prop('spire', x, y); return this; }
  begin(x: number, y = this.top(x)): this { this.start = { x, y }; return this; }
  end(x: number, y = this.top(x)): this { this.exit = { x, y }; return this; }
  plat(x: number, y: number, w: number, bx: number, by: number, spd = 1, k = 'lift'): this { this.plats.push({ x, y, w, bx, by, spd, k }); return this; }
  wave(t: number, k: string, n: number, x: number, y = this.top(x)): this { this.waves.push({ t, k, n, x, y }); return this; }
}
