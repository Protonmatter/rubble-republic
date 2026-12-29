// Terrain queries, body movement, destruction, structural collapse, fire and explosions.
import { TS, EPS, rnd, len, clamp } from './math.ts';
import { MATS, SOLID, FLUID, T } from './tiles.ts';
import { emit, type Body, type State } from './state.ts';
import type { Dmg } from '../content/weapons.ts';

export const HIT = { L: 1, R: 2, UP: 4, DOWN: 8 } as const;
export const COLLAPSE_CAP = 420;

export const tileAt = (s: State, tx: number, ty: number): number =>
  tx < 0 || tx >= s.W ? T.BEDROCK : ty < 0 || ty >= s.H ? T.AIR : s.t[ty * s.W + tx];
export const solidAt = (s: State, tx: number, ty: number): boolean => SOLID[tileAt(s, tx, ty)];
export const solidPx = (s: State, x: number, y: number): boolean => solidAt(s, Math.floor(x / TS), Math.floor(y / TS));

/** Moves a body with centre x and feet y. Returns HIT flags. */
export function moveBody(s: State, e: Body, w: number, h: number, drop = false): number {
  let hit = 0;
  const hw = w / 2;
  if (e.plat) {
    const p = s.plats.find((q) => q.id === e.plat);
    if (p && Math.abs(e.x - p.x) < p.w / 2 + hw && e.vy >= 0) {
      const nx = e.x + p.vx, side = p.vx > 0 ? nx + hw : nx - hw;
      if (!solidPx(s, side, e.y - 4)) e.x = nx;
      if (!solidPx(s, e.x, p.y - h) || p.vy > 0) e.y = p.y;
    } else e.plat = 0;
  }
  if (e.vx !== 0) {
    const nx = e.x + e.vx;
    const y0 = Math.floor((e.y - h + EPS) / TS), y1 = Math.floor((e.y - EPS) / TS);
    const tx = e.vx > 0 ? Math.floor((nx + hw - EPS) / TS) : Math.floor((nx - hw + EPS) / TS);
    let block = false;
    for (let ty = y0; ty <= y1 && !block; ty++) block = solidAt(s, tx, ty);
    if (block) {
      const at = e.vx > 0 ? tx * TS - hw : (tx + 1) * TS + hw;
      if (Math.abs(at - e.x) <= Math.abs(e.vx) + 1) e.x = at;
      hit |= e.vx > 0 ? HIT.R : HIT.L; e.vx = 0;
    } else e.x = nx;
  }
  const oy = e.y;
  let ny = oy + e.vy;
  e.ground = false;
  const x0 = Math.floor((e.x - hw + EPS) / TS), x1 = Math.floor((e.x + hw - EPS) / TS);
  if (e.vy >= 0) {
    const ty = Math.floor((ny - EPS) / TS);
    for (let tx = x0; tx <= x1; tx++) {
      const m = MATS[tileAt(s, tx, ty)];
      if (m.solid || ((m.oneway || (m.climb && !MATS[tileAt(s, tx, ty - 1)].climb)) && !drop && oy <= ty * TS + 0.01)) { // Planks and ladder tops hold from above.
        if (ty * TS >= oy - 0.01 - Math.abs(e.vy)) { ny = ty * TS; hit |= HIT.DOWN; e.ground = true; }
        break;
      }
    }
    if (!drop) for (const p of s.plats) {
      if (Math.abs(e.x - p.x) < p.w / 2 + hw - 1 && oy <= p.y - Math.min(0, p.vy) + 1.5 && ny >= p.y - 0.01 && ny - p.y < 12) {
        ny = p.y; hit |= HIT.DOWN; e.ground = true; e.plat = p.id;
      }
    }
    if (hit & HIT.DOWN) e.vy = 0; else e.plat = 0;
  } else {
    e.plat = 0;
    const ty = Math.floor((ny - h + EPS) / TS);
    let c = false;
    for (let tx = x0; tx <= x1; tx++) if (solidAt(s, tx, ty)) c = true;
    if (c) {
      // Corner correction: slide around a ledge that only clips the edge of the head.
      const l = solidAt(s, x0, ty), r = solidAt(s, x1, ty);
      const fixL = l && !r ? (x0 + 1) * TS + hw - e.x : 9, fixR = r && !l ? e.x - (x1 * TS - hw) : 9;
      if (fixL <= 4) { e.x += fixL; c = false; } else if (fixR <= 4) { e.x -= fixR; c = false; }
    }
    if (c) { ny = (ty + 1) * TS + h; e.vy = 0; hit |= HIT.UP; }
  }
  e.y = ny;
  return hit;
}

/** Straight line of sight through terrain. */
export function los(s: State, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(len(dx, dy) / 7);
  for (let i = 1; i < n; i++) if (solidPx(s, x0 + (dx * i) / n, y0 + (dy * i) / n)) return false;
  return true;
}

const touch = (s: State, tx: number, ty: number): void => {
  if (tx >= 0 && tx < s.W && ty >= 0 && ty < s.H) { const i = ty * s.W + tx; if (s.t[i] && !FLUID[s.t[i]]) s.dq.push(i); }
};
export const wake = (s: State, tx: number, ty: number): void => { touch(s, tx - 1, ty); touch(s, tx + 1, ty); touch(s, tx, ty - 1); touch(s, tx, ty + 1); };

export function destroyTile(s: State, tx: number, ty: number): void {
  const i = ty * s.W + tx, k = s.t[i], m = MATS[k];
  if (!k || m.hp >= 255) return;
  s.rubble++; s.t[i] = 0; s.hp[i] = 0;
  emit(s, 'brk', tx * TS + 8, ty * TS + 8, { m: k });
  if (m.boom) s.blasts.push({ x: tx * TS + 8, y: ty * TS + 8, r: m.boom, d: 12, own: 8, t: 5 + Math.floor(rnd(s) * 5) });
  if (m.regrow) s.regrow.push(i, s.tick + 420);
  wake(s, tx, ty);
}

/** Applies damage to one tile. Returns true if the tile broke. */
export function damageTile(s: State, tx: number, ty: number, dmg: number, type: Dmg, own: number): boolean {
  if (tx < 0 || ty < 0 || tx >= s.W || ty >= s.H || dmg <= 0) return false;
  const i = ty * s.W + tx, k = s.t[i];
  if (!k) return false;
  const m = MATS[k];
  if (m.hp === 0 || m.hp >= 255) return false;
  if (type === 'fire' && m.flam) ignite(s, tx, ty);
  const d = type === 'acid' ? dmg : dmg - m.armor;
  if (d <= 0) return false;
  if (s.hp[i] <= d) { destroyTile(s, tx, ty); return true; }
  s.hp[i] -= Math.floor(d);
  emit(s, 'chip', tx * TS + 8, ty * TS + 8, { m: k });
  return false;
}

export function ignite(s: State, tx: number, ty: number): void {
  if (s.fires.length >= 140 || tx < 0 || ty < 0 || tx >= s.W || ty >= s.H) return;
  for (const f of s.fires) if (f.x === tx && f.y === ty) { f.l = Math.max(f.l, 90); return; }
  s.fires.push({ x: tx, y: ty, l: 150 });
}

export function stepFires(s: State): void {
  for (const f of s.fires) {
    f.l--;
    if ((f.l + f.x * 7) % 26 !== 0) continue;
    const k = tileAt(s, f.x, f.y);
    if (MATS[k].flam) {
      f.l = Math.max(f.l, 27);
      damageTile(s, f.x, f.y, 1, 'crush', -1);
      for (let d = 0; d < 4; d++) {
        const nx = f.x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = f.y + (d === 2 ? -1 : d === 3 ? 1 : 0);
        if (MATS[tileAt(s, nx, ny)].flam && rnd(s) < (d === 2 ? 0.8 : 0.6)) ignite(s, nx, ny);
      }
    }
  }
  s.fires = s.fires.filter((f) => f.l > 0);
}

const mark = { a: new Uint32Array(0), g: 0 };
/** Checks tiles next to fresh holes. Unsupported components become falling groups. */
export function settle(s: State): void {
  if (!s.dq.length) return;
  const dq = s.dq; s.dq = [];
  if (mark.a.length < s.t.length) { mark.a = new Uint32Array(s.t.length); mark.g = 0; }
  const start = mark.g + 1;
  for (const i of dq) {
    const k = s.t[i];
    if (!k || FLUID[k] || k === T.BEDROCK || k === T.DOOR) continue;
    if (MATS[k].falls) {
      const b = i + s.W;
      if (b < s.t.length && !SOLID[s.t[b]] && s.t[b] !== T.PLANK) { detach(s, [i]); continue; }
      if (b >= s.t.length) continue;
    }
    if (mark.a[i] >= start) continue;
    const g = ++mark.g, q = [i];
    mark.a[i] = g;
    let held = false;
    for (let n = 0; n < q.length && !held; n++) {
      const c = q[n], x = c % s.W, y = (c - x) / s.W;
      if (x === 0 || x === s.W - 1 || y === s.H - 1 || s.t[c] === T.BEDROCK || s.t[c] === T.DOOR || q.length > COLLAPSE_CAP) { held = true; break; }
      for (const d of [c - 1, c + 1, c - s.W, c + s.W]) {
        if (d < 0 || d >= s.t.length) continue;
        const kk = s.t[d];
        if (!kk || FLUID[kk]) continue;
        if (mark.a[d] === g) continue;
        if (mark.a[d] >= start) { held = true; break; } // Reached a component already found to be held.
        mark.a[d] = g; q.push(d);
      }
    }
    if (!held) detach(s, q);
  }
}

function detach(s: State, idx: number[]): void {
  const cells: number[] = [];
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  idx.sort((a, b) => a - b);
  for (const i of idx) {
    const x = i % s.W, y = (i - x) / s.W;
    cells.push(x, y, s.t[i], s.hp[i]);
    s.t[i] = 0; s.hp[i] = 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (idx.length === 1) wake(s, x0, y0);
  s.largest = Math.max(s.largest, idx.length);
  s.groups.push({ id: s.nid++, cells, off: 0, vy: 0.4, x0, x1, y0, y1 });
  if (idx.length > 6) emit(s, 'creak', ((x0 + x1) / 2) * TS, y0 * TS, { n: idx.length });
}

/** Advances falling groups. onCrush is called for each cell so bodies below take damage. */
export function stepGroups(s: State, onCrush: (g: State['groups'][number], vy: number) => void): void {
  if (!s.groups.length) return;
  const keep: State['groups'] = [];
  for (const g of s.groups) {
    g.vy = Math.min(g.vy + 0.22 * s.mods.grav, 6.5);
    const next = g.off + g.vy, row = Math.ceil(next / TS), cur = Math.ceil(g.off / TS);
    let land = false;
    if (row > cur) {
      const c = g.cells;
      for (let n = 0; n < c.length && !land; n += 4) {
        const y = c[n + 1] + row;
        if (y < s.H && y >= 0) { const k = s.t[y * s.W + c[n]]; if (SOLID[k] || (k === T.PLANK && c.length === 4)) land = true; }
      }
    }
    g.off = next;
    onCrush(g, g.vy);
    if (!land) { if (g.y0 * TS + g.off < s.H * TS) keep.push(g); continue; }
    const hard = g.vy > 3, c = g.cells;
    for (let n = 0; n < c.length; n += 4) {
      const x = c[n], y = c[n + 1] + cur, k = c[n + 2];
      if (y < 0 || y >= s.H) continue;
      const i = y * s.W + x;
      if (s.t[i] && !FLUID[s.t[i]]) { emit(s, 'brk', x * TS + 8, y * TS + 8, { m: k }); continue; }
      if (hard && k !== T.SAND && rnd(s) < 0.4) {
        emit(s, 'brk', x * TS + 8, y * TS + 8, { m: k });
        if (MATS[k].boom) s.blasts.push({ x: x * TS + 8, y: y * TS + 8, r: MATS[k].boom!, d: 12, own: 8, t: 2 });
        continue;
      }
      s.t[i] = k; s.hp[i] = Math.max(1, c[n + 3]);
      s.dq.push(i);
      if (i - s.W >= 0 && s.t[i - s.W]) s.dq.push(i - s.W);
    }
    emit(s, 'land', ((g.x0 + g.x1 + 1) / 2) * TS, (g.y1 + 1 + cur) * TS, { n: c.length / 4, v: g.vy });
  }
  s.groups = keep;
}

/** Tile part of an explosion. Entity damage is in combat.ts. */
export function blastTiles(s: State, x: number, y: number, r: number, d: number, own: number): void {
  const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS), y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const q = len(tx * TS + 8 - x, ty * TS + 8 - y);
    if (q > r + 4) continue;
    damageTile(s, tx, ty, Math.max(1, Math.round(d * (1.15 - 0.75 * clamp(q / r, 0, 1)))), 'blast', own);
  }
}

export function stepRegrow(s: State): void {
  if (!s.regrow.length || s.tick % 15) return;
  const keep: number[] = [];
  for (let n = 0; n < s.regrow.length; n += 2) {
    const i = s.regrow[n], at = s.regrow[n + 1];
    if (s.tick < at) { keep.push(i, at); continue; }
    if (s.t[i]) continue;
    const x = i % s.W, y = (i - x) / s.W, cx = x * TS + 8, cy = (y + 1) * TS;
    const near = (b: { x: number; y: number }) => Math.abs(b.x - cx) < 22 && b.y > y * TS - 6 && b.y < cy + 30;
    if (s.players.some((p) => p.on && p.alive && near(p)) || s.ents.some(near)) { keep.push(i, s.tick + 60); continue; }
    if (!wakeable(s, x, y)) { keep.push(i, s.tick + 60); continue; }
    s.t[i] = T.FLESH; s.hp[i] = MATS[T.FLESH].hp;
    emit(s, 'grow', cx, cy - 8);
  }
  s.regrow = keep;
}
const wakeable = (s: State, x: number, y: number): boolean => solidAt(s, x - 1, y) || solidAt(s, x + 1, y) || solidAt(s, x, y + 1) || solidAt(s, x, y - 1);
