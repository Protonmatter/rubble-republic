import { MOD } from '../content/break.ts';
import { clearPendingCuts, crewCause, markCut, markDrop, markLoadSupports, markRailDamage } from '../content/contracts.ts';
import { gameplayTick } from './state.ts';
// Terrain queries, body movement, destruction, structural collapse, fire and explosions.
import { TS, EPS, rnd, len, clamp, icos, isin, sign } from './math.ts';
import { BUILT, MATS, SOLID, FLUID, T } from './tiles.ts';
import { emit, freeze, type Body, type Group, type State } from './state.ts';
import { ENEMIES } from '../content/enemies.ts';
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

function touch(s: State, x: number, y: number, owner: number) {
  if (x < 0 || x >= s.W || y < 0 || y >= s.H) return;
  const cell = y * s.W + x;
  if (s.t[cell] && !FLUID[s.t[cell]]) s.dq.push(owner < 0 ? cell : { cell, owner });
}
export function wake(s: State, x: number, y: number, owner = -1) {
  touch(s, x - 1, y, owner);
  touch(s, x + 1, y, owner);
  touch(s, x, y - 1, owner);
  touch(s, x, y + 1, owner);
}

export function destroyTile(s: State, tx: number, ty: number, owner = -1): void {
  const i = ty * s.W + tx, k = s.t[i], m = MATS[k];
  if (!k || m.hp >= 255) return;
  markCut(s, tx, ty, owner);
  markRailDamage(s, tx, ty);
  // Only Derby's destructible towers score. Tool-built concrete, grates and
  // planks remain ineligible even if they collapse and land somewhere else.
  if (s.job?.party === 'derby' && s.timer < 3600 && s.players[owner]?.on &&
      (k === T.WOOD || k === T.BRICK || k === T.TNT)) s.players[owner].points++;
  s.rubble++; s.t[i] = 0; s.hp[i] = 0;
  emit(s, 'brk', tx * TS + 8, ty * TS + 8, { m: k });
  if (m.boom) s.blasts.push({ x: tx * TS + 8, y: ty * TS + 8, r: m.boom, d: 12, own: 8, by: owner, t: 5 + Math.floor(rnd(s) * 5) });
  if (m.regrow) s.regrow.push(i, gameplayTick(s) + 420);
  wake(s, tx, ty, owner);
}

/** Applies damage to one tile. Returns true if the tile broke. */
export function damageTile(s: State, tx: number, ty: number, dmg: number, type: Dmg, own: number): boolean {
  if (tx < 0 || ty < 0 || tx >= s.W || ty >= s.H || dmg <= 0) return false;
  const i = ty * s.W + tx, k = s.t[i];
  if (!k) return false;
  const m = MATS[k];
  if (m.hp === 0 || m.hp >= 255) return false;
  if (type === 'fire' && m.flam) ignite(s, tx, ty, own);
  const flags=s.job?.flags??0;
  if(flags&MOD.double)dmg*=2;
  const d = flags&MOD.one ? 255 : type === 'acid' ? dmg : dmg - m.armor;
  if (d <= 0) return false;
  if (s.hp[i] <= d) { destroyTile(s, tx, ty, crewCause(s, own) ? own : -1); return true; }
  s.hp[i] -= Math.floor(d);
  emit(s, 'chip', tx * TS + 8, ty * TS + 8, { m: k });
  return false;
}

/** Fire belongs to whoever lit it first. An ownerless fire can still be claimed. */
export function ignite(s: State, tx: number, ty: number, by = -1): void {
  if (!crewCause(s, by)) by = -1;
  if (s.fires.length >= 140 || tx < 0 || ty < 0 || tx >= s.W || ty >= s.H) return;
  for (const f of s.fires) if (f.x === tx && f.y === ty) { f.l = Math.max(f.l, 90); if (f.by < 0) f.by = by; return; }
  s.fires.push({ x: tx, y: ty, l: 150, by });
}

export function stepFires(s: State): void {
  for (const f of s.fires) {
    f.l--;
    if ((f.l + f.x * 7) % 26 !== 0) continue;
    const k = tileAt(s, f.x, f.y);
    if (MATS[k].flam) {
      f.l = Math.max(f.l, 27);
      damageTile(s, f.x, f.y, 1, 'crush', f.by);
      for (let d = 0; d < 4; d++) {
        const nx = f.x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = f.y + (d === 2 ? -1 : d === 3 ? 1 : 0);
        if (MATS[tileAt(s, nx, ny)].flam && rnd(s) < (d === 2 ? 0.8 : 0.6)) ignite(s, nx, ny, f.by);
      }
    }
  }
  s.fires = s.fires.filter((f) => f.l > 0);
}

const mark = { a: new Uint32Array(0), g: 0 };
/** Structure walks use their own marks, so they never read as held ground in settle. */
const walk = { a: new Uint32Array(0), g: 0 };
const fresh = (s: State): number => { if (walk.a.length < s.t.length) { walk.a = new Uint32Array(s.t.length); walk.g = 0; } return ++walk.g; };
/** Checks tiles next to fresh holes. Unsupported components become falling groups. */
export function settle(s: State): void {
  if (!s.dq.length) return;
  // Stability checks must run in insertion order. Contract attribution is independent.
  const dq = s.dq;
  s.dq = [];
  if (mark.a.length < s.t.length) { mark.a = new Uint32Array(s.t.length); mark.g = 0; }
  const start = mark.g + 1;
  for (const check of dq) {
    const i = typeof check === 'number' ? check : check.cell;
    const owner = typeof check === 'number' ? -1 : check.owner;
    const k = s.t[i];
    if (!k || FLUID[k] || k === T.BEDROCK || k === T.DOOR) continue;
    if (MATS[k].falls) {
      const b = i + s.W;
      if (b < s.t.length && !SOLID[s.t[b]] && s.t[b] !== T.PLANK) { detach(s, [i], owner); continue; }
      if (b >= s.t.length) continue;
    }
    if (BUILT[k] && !SOLID[s.t[i + s.W] ?? 1] && lean(s, i, owner)) continue;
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
    if (!held && !timber(s, q, owner)) detach(s, q, owner);
  }
  clearPendingCuts(s);
}

/* ---------- Toppling ---------- */
const booth = (s: State, x0: number, x1: number): boolean => s.props.some((o) => o.k === 'booth' && !o.on && o.x > (x0 - 1) * TS && o.x < (x1 + 2) * TS);
const slender = (n: number, w: number, h: number): boolean => n >= 6 && n <= 260 && h >= 5 && h > w * 1.2;
/** A long level run counts as ground, even when it is paved. */
function paved(s: State, i: number): boolean {
  const x = i % s.W, row = i - x; let a = x, b = x;
  while (a > 0 && x - a < 14 && SOLID[s.t[row + a - 1]]) a--;
  while (b < s.W - 1 && b - x < 14 && SOLID[s.t[row + b + 1]]) b++;
  return b - a >= 13;
}
/** The outer corner a structure turns on: its last foot on the falling side, even when that foot was just cut short. */
function corner(s: State, q: number[], tip: number, base: number): [number, number] {
  let px = tip > 0 ? -1 : 1e9, py = 0;
  for (const c of q) {
    const x = c % s.W, y = (c - x) / s.W;
    if (y < base - 4 || (tip > 0 ? x < px : x > px)) continue;
    py = x === px ? Math.max(py, y) : y; px = x;
  }
  return [(tip > 0 ? px + 1 : px) * TS, (py + 1) * TS];
}
/** Checks what stands above a fresh hole. If its weight is no longer over its feet, it goes over. */
function lean(s: State, i: number, owner: number): boolean {
  const W = s.W, cut = (i - (i % W)) / W + 1, q = [i], g = fresh(s);
  let x0 = 1e9, x1 = -1, y0 = 1e9, sum = 0, L = 1e9, R = -1;
  walk.a[i] = g;
  for (let n = 0; n < q.length; n++) {
    const c = q[n], x = c % W, y = (c - x) / W;
    if (x === 0 || x === W - 1 || q.length > 260) return false;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); sum += x + 0.5;
    if (y === cut && SOLID[s.t[c + W] ?? 1]) { L = Math.min(L, x); R = Math.max(R, x + 1); }
    for (const d of [c - 1, c + 1, c - W, c + W]) {
      if (d < 0 || d >= s.t.length || walk.a[d] === g) continue;
      const k = s.t[d];
      if (!SOLID[k] || (d - (d % W)) / W > cut) continue;
      if (!BUILT[k]) return false; // Anchored to natural ground.
      walk.a[d] = g; q.push(d);
    }
  }
  if (R < 0 || !slender(q.length, x1 - x0 + 1, cut - y0 + 1) || booth(s, x0, x1)) return false;
  const com = sum / q.length, tip = com < L - 0.2 ? -1 : com > R + 0.2 ? 1 : 0;
  if (!tip) return false;
  detach(s, q, owner, tip, ...corner(s, q, tip, cut));
  return true;
}
/** A slender structure that lost every foot at once falls away from the nearest hero. */
function timber(s: State, q: number[], owner: number): boolean {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, sum = 0, built = 0;
  for (const c of q) { const x = c % s.W, y = (c - x) / s.W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum += x + 0.5; if (BUILT[s.t[c]]) built++; }
  if (!slender(q.length, x1 - x0 + 1, y1 - y0 + 1) || built < q.length * 0.6 || booth(s, x0, x1)) return false;
  let ground = false;
  for (const c of q) { const x = c % s.W; if ((c - x) / s.W !== y1) continue; for (let j = 1; j < 4; j++) if (solidAt(s, x, y1 + j)) ground = true; }
  if (!ground) return false;
  const com = (sum / q.length) * TS;
  let near = 1e9, tip = 1;
  for (const p of s.players) if (p.on && p.alive) { const d = Math.abs(p.x - com); if (d < near) { near = d; tip = p.x > com ? -1 : 1; } }
  detach(s, q, owner, tip, ...corner(s, q, tip, y1), 0.3);
  return true;
}
/** Knocks over the slender structure that owns tile i. */
function shove(s: State, i: number, tip: number): boolean {
  const W = s.W, q = [i], g = fresh(s);
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, stands = false;
  walk.a[i] = g;
  for (let n = 0; n < q.length; n++) {
    const c = q[n], x = c % W, y = (c - x) / W;
    if (x === 0 || x === W - 1 || y === s.H - 1 || q.length > 260) return false;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (const d of [c - 1, c + 1, c - W, c + W]) {
      if (d < 0 || walk.a[d] === g) continue;
      const k = s.t[d];
      if (!SOLID[k]) continue;
      if (!BUILT[k] || (d === c + W && paved(s, d))) { if (d !== c + W) return false; stands = true; continue; }
      walk.a[d] = g; q.push(d);
    }
  }
  if (!stands || !slender(q.length, x1 - x0 + 1, y1 - y0 + 1) || booth(s, x0, x1)) return false;
  detach(s, q, -1, tip, ...corner(s, q, tip, y1), 1);
  return true;
}
/** A chasing machine knocks structures over in front of itself. */
export function flatten(s: State, x: number, dir: number): void {
  if (x < 1 || x >= s.W - 1) return;
  for (let y = 0; y < s.H - 1; y++) { const i = y * s.W + x; if (BUILT[s.t[i]] && !paved(s, i) && !shove(s, i, dir)) damageTile(s, x, y, 99, 'crush', -1); }
}
/** Removes the scaffold drawn behind a structure that is gone. The array is shared with snapshots, so it is replaced. */
function strip(s: State, cells: number[]): void {
  const lo = new Map<number, number>(), hi = new Map<number, number>();
  for (let n = 0; n < cells.length; n += 4) { const x = cells[n], y = cells[n + 1]; if (!BUILT[cells[n + 2]]) continue; lo.set(y, Math.min(lo.get(y) ?? x, x)); hi.set(y, Math.max(hi.get(y) ?? x, x)); }
  const bg = s.bg.slice(); let hit = false;
  for (const [y, a] of lo) for (let x = a; x <= hi.get(y)!; x++) { const i = y * s.W + x; if (bg[i] === 2 || bg[i] === 4 || bg[i] === 5) { bg[i] = 0; hit = true; } }
  if (hit) s.bg = bg;
}
/** Throws off whoever stood on a structure that starts to go over. */
function ride(s: State, owner:number,tip: number, x0: number, x1: number, y0: number, y1: number, n: number): void {
  const mid = ((x0 + x1 + 1) / 2) * TS, top = y0 * TS;
  emit(s, 'creak', mid, top, { n, tip });
  let by = -1, near = 240;
  for (const p of s.players) if (p.on && p.alive && Math.abs(p.x - mid) < near) { near = Math.abs(p.x - mid); by = p.slot; }
  by=owner;
  for (const e of s.ents) if (e.hp > 0 && e.x > x0 * TS - 6 && e.x < (x1 + 1) * TS + 6 && e.y > top - 20 && e.y < y1 * TS && !ENEMIES[e.k].boss && !ENEMIES[e.k].fly && !e.held) { e.toss = 90; e.by = by; e.vx = tip * (0.8 + (y1 * TS - e.y) / 110); e.vy = -2; e.ground = false; }
  scare(s, mid + tip * (y1 - y0) * 8, y1 * TS, 60 + (y1 - y0) * 10, 90);
}
/** Pixel centre of cell n of a toppling group. */
export function tipAt(g: Group, n: number): [number, number] {
  const c = g.cells, a = g.ang * g.tip, co = icos(a), si = isin(a), rx = c[n] * TS + 8 - g.px, ry = c[n + 1] * TS + 8 - g.py;
  return [g.px + rx * co - ry * si, g.py + g.off + rx * si + ry * co];
}
/** Pixel speed of a cell at this distance from the pivot. */
export const tipSpeed = (g: Group, x: number, y: number): number => len(x - g.px, y - g.py - g.off) * g.av * 0.00613592;
/** One tick of a structure going over. Returns false once it is rubble. */
function swing(s: State, g: Group, onCrush: (g: Group, vy: number) => void): boolean {
  if (solidPx(s, g.px - g.tip * 5, g.py + g.off + 2)) g.vy = 0;
  else { g.vy = Math.min(g.vy + 0.25 * s.mods.grav, 6); g.off += g.vy; }
  g.av = Math.min(g.av + (0.035 + 0.011 * g.ang) * (0.5 + 0.5 * s.mods.grav), 6.5);
  g.ang += g.av;
  onCrush(g, g.av);
  const n = g.cells.length / 4;
  let block = 0;
  for (let m = 0; m < g.cells.length; m += 4) {
    const [x, y] = tipAt(g, m), tx = Math.floor(x / TS), ty = Math.floor(y / TS), k = tileAt(s, tx, ty);
    if (!SOLID[k]) continue;
    const v = tipSpeed(g, x, y), i = ty * s.W + tx;
    if (k === T.BEDROCK || k === T.DOOR || ty < 0 || tx < 0 || tx >= s.W) { block++; continue; }
    if (BUILT[k] && v > 0.8 && shove(s, i, g.tip)) continue;
    if (!damageTile(s, tx, ty, BUILT[k] ? 3 + v * 2 : Math.max(0, v - 2), 'crush', -1)) block += BUILT[k] ? 0.4 : 1;
  }
  if (g.y0 * TS + g.off > s.H * TS) return false;
  if (g.ang < 246 && (block < Math.max(2, n * 0.14) || g.ang < 36)) return true;
  let mx = 0, my = 0;
  for (let m = 0; m < g.cells.length; m += 4) {
    const [x, y] = tipAt(g, m), tx = Math.floor(x / TS), ty = Math.floor(y / TS), k = g.cells[m + 2], i = ty * s.W + tx;
    mx += x / n; my += y / n;
    if (tx >= 0 && tx < s.W && ty >= 0 && ty < s.H && !s.t[i] && !MATS[k].boom && k !== T.GLASS && rnd(s) < 0.42) { s.t[i] = k; s.hp[i] = Math.max(1, Math.ceil(g.cells[m + 3] / 2)); s.dq.push(i); continue; }
    emit(s, 'brk', x, y, { m: k });
    if (MATS[k].boom) s.blasts.push({ x, y, r: MATS[k].boom!, d: 12, own: 8, t: 2 + (m % 12) });
  }
  emit(s, 'crash', mx, my, { n, v: g.av });
  scare(s, mx, my, 190, 130);
  freeze(s, 4);
  return false;
}
/** Panics people near a point. Machines, bugs and bosses keep their nerve. */
export function scare(s: State, x: number, y: number, r: number, t: number): void {
  for (const e of s.ents) {
    const nerve = ENEMIES[e.k].fear ?? 0;
    if (!nerve || e.hp <= 0 || e.down > 0 || e.held || e.fear > 20 || len(e.x - x, e.y - y) > r || rnd(s) > nerve) continue;
    e.fear = t + Math.floor(rnd(s) * 40); e.run = sign(e.x - x) || 1; e.burst = 0; e.st = 0; e.a = 0; e.al = Math.max(e.al, 1);
    if (e.ground) e.vy = -2.3;
    emit(s, 'panic', e.x, e.y - 20, { k: e.k });
  }
}

function detach(s: State, idx: number[], owner: number, tip = 0, px = 0, py = 0, av = 0): void {
  const brace=s.props.find(o=>o.k==='brace'&&o.hp>0&&idx.includes(o.n));
  if(brace){if(owner>=0)brace.cutBy=owner;return}
  const cutter=owner;
  const cells: number[] = [];
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  idx.sort((a, b) => a - b);
  for (const i of idx) {
    const x = i % s.W, y = (i - x) / s.W;
    markRailDamage(s, x, y);
    cells.push(x, y, s.t[i], s.hp[i]);
    s.t[i] = 0; s.hp[i] = 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if(idx.length>1 && y1>y0)for(const p of s.players){
    if(!p.on||!p.alive||p.anchor<0||!idx.includes(p.anchor))continue;
    tip=p.x<(p.anchor%s.W+.5)*TS?-1:1;
    [px,py]=corner(s,idx,tip,y1);p.anchor=-1;owner=p.slot;break;
  }
  if (idx.length === 1) wake(s, x0, y0);
  if (tip) for (let n = 0; n < cells.length; n += 4) wake(s, cells[n], cells[n + 1]);
  if (idx.length > 14 || tip) strip(s, cells);
  markLoadSupports(s, owner, idx);
  markDrop(s,x0,x1,y0,y1,idx.length);
  s.largest = Math.max(s.largest, idx.length);
  if(idx.length>=4 && s.players[owner]?.on){
    const p=s.players[owner];p.falls=(p.falls??0)+1;
    if(cutter!==owner&&s.players[cutter]?.on){const q=s.players[cutter];q.assists=(q.assists??0)+1}
    if(tip)emit(s,'get',px,py-45,{s:'P'+(owner+1)+' PULL / '+idx.length+' DOWN'});
  }
  s.groups.push({ owner,id: s.nid++, cells, off: 0, vy: tip ? 0 : 0.4, x0, x1, y0, y1, tip, ang: 0, av, px, py });
  if (tip) return ride(s, owner,tip, x0, x1, y0, y1, idx.length);
  if (idx.length > 6) emit(s, 'creak', ((x0 + x1) / 2) * TS, y0 * TS, { n: idx.length });
}

/** Advances falling groups. onCrush is called for each cell so bodies below take damage. */
export function stepGroups(s: State, onCrush: (g: State['groups'][number], vy: number) => void): void {
  if (!s.groups.length) return;
  const keep: State['groups'] = [], count = s.groups.length;
  for (let at = 0; at < count; at++) {
    const g = s.groups[at];
    if (g.tip) { if (swing(s, g, onCrush)) keep.push(g); continue; }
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
  s.groups = keep.concat(s.groups.slice(count));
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
  if (!s.regrow.length || gameplayTick(s) % 15) return;
  const keep: number[] = [];
  for (let n = 0; n < s.regrow.length; n += 2) {
    const i = s.regrow[n], at = s.regrow[n + 1];
    if (gameplayTick(s) < at) { keep.push(i, at); continue; }
    if (s.t[i]) continue;
    const x = i % s.W, y = (i - x) / s.W, cx = x * TS + 8, cy = (y + 1) * TS;
    const near = (b: { x: number; y: number }) => Math.abs(b.x - cx) < 22 && b.y > y * TS - 6 && b.y < cy + 30;
    if (s.players.some((p) => p.on && p.alive && near(p)) || s.ents.some(near)) { keep.push(i, gameplayTick(s) + 60); continue; }
    if (!wakeable(s, x, y)) { keep.push(i, gameplayTick(s) + 60); continue; }
    s.t[i] = T.FLESH; s.hp[i] = MATS[T.FLESH].hp;
    emit(s, 'grow', cx, cy - 8);
  }
  s.regrow = keep;
}
const wakeable = (s: State, x: number, y: number): boolean => solidAt(s, x - 1, y) || solidAt(s, x + 1, y) || solidAt(s, x, y + 1) || solidAt(s, x, y - 1);
