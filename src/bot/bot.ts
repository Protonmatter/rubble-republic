// Plays the game through the same input bits a person uses. Used by tests, attract mode and AI teammates.
import { TS, sign } from '../sim/math.ts';
import { MATS, T } from '../sim/tiles.ts';
import { B, hazardPhase, type Player, type State } from '../sim/state.ts';
import { los, solidPx, tileAt } from '../sim/world.ts';
import { ENEMIES } from '../content/enemies.ts';

interface RescueDetour {
  id: number;
  best: number;
  at: number;
  until: number;
  mission: number;
  wipes: number;
  deaths: number;
}
export interface BotMem { detour?: RescueDetour; path: Int32Array | null; i: number; at: number; cell: number; stuck: number; wig: number; wigD: number; goal: number; rnd: number; fail: number; tid: number; salt: number; best: number; bestAt: number; gkey: number }
export const newBot = (seed = 1): BotMem => ({ path: null, i: 0, at: -999, cell: -1, stuck: 0, wig: 0, wigD: 1, goal: -1, rnd: seed * 7919 + 1, fail: 0, tid: 0, salt: 0, best: 9999, bestAt: 0, gkey: -1 });
const roll = (m: BotMem): number => { m.rnd = (Math.imul(m.rnd, 1103515245) + 12345) & 0x7fffffff; return m.rnd / 0x7fffffff; };

const A = 16;
let G = new Float32Array(0), P = new Int32Array(0), heapK = new Float32Array(0), heapV = new Int32Array(0);

/** A* over (cell, air budget). Knows walking, jumping, wall climbing, ladders, digging, falling and lift paths. */
export function plan(s: State, fx: number, fy: number, gx: number, gy: number, reach = 0, salt = 0): Int32Array | null {
  const W = s.W, H = s.H, N = W * H * A;
  if (G.length < N) { G = new Float32Array(N); P = new Int32Array(N); heapK = new Float32Array(N * 2); heapV = new Int32Array(N * 2); }
  G.fill(1e9, 0, N);
  const lift = new Uint8Array(W * H), hot = new Uint8Array(W * H);
  for (const p of s.plats) { const n = Math.ceil(Math.max(Math.abs(p.bx - p.ax), Math.abs(p.by - p.ay)) / 8) || 1; for (let i = 0; i <= n; i++) { const x = p.ax + ((p.bx - p.ax) * i) / n, y = p.ay + ((p.by - p.ay) * i) / n; for (let q = -p.w / 2 + 6; q < p.w / 2; q += 8) { const c = Math.floor((y - 2) / TS) * W + Math.floor((x + q) / TS); if (c >= 0 && c < W * H) lift[c] = 1; } } }
  for (const f of s.fires) for (const d of [0, -W]) { const c = f.y * W + f.x + d; if (c >= 0) hot[c] = 1; }
  let hn = 0;
  const up = Math.min(7, Math.floor(3 / s.mods.grav)), far = Math.min(A - 1, Math.floor(3 / s.mods.grav) + Math.floor(3 / s.mods.grav)); // Jump reach grows as gravity drops.
  const push = (k: number, v: number) => { let i = hn++; while (i > 0) { const q = (i - 1) >> 1; if (heapK[q] <= k) break; heapK[i] = heapK[q]; heapV[i] = heapV[q]; i = q; } heapK[i] = k; heapV[i] = v; };
  const pop = (): number => { const r = heapV[0], k = heapK[--hn], v = heapV[hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = v; return r; };
  const tl = (x: number, y: number) => tileAt(s, x, y), solid = (x: number, y: number) => MATS[tl(x, y)].solid;
  const wallAt = (x: number, y: number) => (x > 0 && solid(x - 1, y)) || (x < W - 1 && solid(x + 1, y));
  const dig = (x: number, y: number): number => { const m = MATS[tl(x, y)]; return !m.solid ? 0 : m.hp >= 255 ? 1e6 : m.boom ? 60 : (m.flam && solid(x, y - 1) ? 22 : 0) + 5 + (m.armor ? 60 : 0) + s.hp[y * W + x] * 3; };
  const h = (x: number, y: number) => Math.abs(x - gx) + Math.abs(y - gy) * 1.05;
  const s0 = (fy * W + fx) * A; G[s0] = 0; P[s0] = -1; push(h(fx, fy), s0);
  let best = s0, bestH = 1e9, end = -1, exp = 0;
  while (hn && exp++ < 400000) {
    const n = pop(), a0 = n % A, c = (n - a0) / A, x = c % W, y = (c - x) / W, g = G[n];
    const hh = h(x, y); if (hh < bestH) { bestH = hh; best = n; }
    if (Math.abs(x - gx) <= reach && Math.abs(y - gy) <= (reach ? 1 : 0)) { end = n; break; }
    const floor = solid(x, y + 1) || tl(x, y + 1) === T.PLANK || tl(x, y + 1) === T.LADDER || lift[c] === 1, lad = MATS[tl(x, y)].climb === true, wall = wallAt(x, y);
    const a = floor || lad || wall ? 0 : a0;
    const go = (nx: number, ny: number, na: number, cost: number) => {
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) return;
      const k = MATS[tl(nx, ny)]; if (k.deadly) return;
      const v = (ny * W + nx) * A + na, q = g + (salt ? cost * (1 + ((Math.imul((nx >> 1) * 73856093 ^ (ny >> 1) * 19349663 ^ salt, 2654435761) >>> 28) / 9)) : cost) + (hot[ny * W + nx] ? 14 : 0) - (lift[ny * W + nx] && !solid(nx, ny + 1) ? cost * 0.7 : 0);
      if (q < G[v] - 1e-4) { G[v] = q; P[v] = n; push(q + h(nx, ny), v); }
    };
    const spikeBelow = MATS[tl(x, y + 1)].deadly;
    // Up.
    const du = dig(x, y - 1);
    if (lad || wall || a < up) { if (du === 0) go(x, y - 1, lad || wallAt(x, y - 1) ? 0 : floor || a > 0 ? a + 1 : 2, 1.3); else if (a === 0 && du < 1e5) go(x, y - 1, 0, du + 4); }
    // A bounce cap throws a body about seven tiles up.
    if (tl(x, y + 1) === T.BOUNCE && y > 6) { let k = 1; while (k <= 6 && !solid(x, y - k)) k++; if (k > 3) go(x, y - k + 1, up, 4); }
    // Sideways.
    for (const d of [-1, 1]) {
      const c2 = dig(x + d, y);
      if (c2 === 0) { if (floor) go(x + d, y, solid(x + d, y + 1) || tl(x + d, y + 1) === T.PLANK || lift[c + d] ? 0 : up, 1); else { const na = Math.max(a, wall && !lad ? far - 3 : up - 1) + 1; if (na <= far) go(x + d, y, na, 1.2); } }
      else if (a === 0 && c2 < 1e5) go(x + d, y, 0, c2 + 1 + (solid(x + d, y + 1) ? 0 : 14));
    }
    // Down.
    if (!spikeBelow && y + 1 < H) { const dd = dig(x, y + 1); if (dd === 0) go(x, y + 1, far - 1, tl(x, y + 1) === T.PLANK ? 2 : 0.9); else if (a === 0 && dd < 1e5) go(x, y + 1, 0, dd + 3); }
  }
  let n = end >= 0 ? end : bestH < h(fx, fy) ? best : -1;
  if (n < 0) return null;
  const out: number[] = [];
  while (n >= 0) { out.push((n - (n % A)) / A); n = P[n]; }
  return Int32Array.from(out.reverse());
}

// Required rescues always go through the objective planner, even at low health.
export function optionalRescue(s: State, p: Player, m: BotMem) {
  if (s.goal === 'rescue' || s.goal === 'demolition' || s.chK || p.lives >= 3) return;
  const cap = s.props.find(o => o.k === 'cap' && Math.abs(o.x - p.x) < 130 && Math.abs(o.y - p.y) < 60);
  if (!cap) return;
  const d = Math.abs(cap.x - p.x) + Math.abs(cap.y - p.y);
  let target = m.detour;
  // A reserve life can respawn far from the previous approach, even without a team wipe.
  if (!target || target.id !== cap.id || target.mission !== s.mission ||
      target.wipes !== s.wipes || target.deaths !== p.deaths) {
    target = m.detour = {
      id: cap.id, best: d, at: s.tick, until: 0,
      mission: s.mission, wipes: s.wipes, deaths: p.deaths,
    };
  }
  if (s.tick < target.until) return;
  if (target.until || d < target.best - 4) {
    target.at = s.tick;
    target.until = 0;
    target.best = d;
  } else if (s.tick - target.at >= 180) {
    target.until = s.tick + 600;
    return;
  }
  return cap;
}

/** Picks what to walk to: [tile x, tile y, reach]. */
function target(s: State, p: Player, m: BotMem): [number, number, number] {
  const cell = (x: number, y: number, r = 0): [number, number, number] => [Math.floor(x / TS), Math.max(0, Math.floor((y - 2) / TS)), r];
  const near = <X extends { id: number; x: number; y: number }>(l: X[]): X | undefined => { const old = l.find((o) => o.id === m.tid); if (old) return old; let b: X | undefined, q = 1e9; for (const o of l) { const d = Math.abs(o.x - p.x) + Math.abs(o.y - p.y); if (d < q) { q = d; b = o; } } if (b) m.tid = b.id; return b; };
  if (s.phase === 'hub') return cell(p.x, p.y);
  // Trains: hide in the nearest alcove until the train has gone past.
  for (const o of s.props) if (o.k === 'train') {
    const c = hazardPhase(s, o), passed = o.on && (o.vx > 0 ? o.x - o.w / 2 > p.x + 30 : o.x + o.w / 2 < p.x - 30), up = Math.floor(o.y / TS) - 6;
    const inLane = p.y > o.y - 110 && p.y < o.y + 20;
    if (!inLane || (o.on ? passed : o.n - c > 200)) continue;
    let b = -1, q = 1e9; for (let x = 0; x < s.W; x++) if (tileAt(s, x, up) === T.PLANK && tileAt(s, x, up - 1) === T.AIR && Math.abs(x * TS + 8 - p.x) < q) { q = Math.abs(x * TS + 8 - p.x); b = x; }
    if (b >= 0 && q < 300) return [b, up - 1, 0];
  }
  const ship = s.props.find((o) => o.k === 'ship');
  if (ship && (s.goalDone || s.goal === 'escape')) return cell(ship.x, ship.y);
  const rescue=optionalRescue(s,p,m);
  if(rescue)return cell(rescue.x,rescue.y);
  let o: { x: number; y: number } | undefined;
  switch (s.goal) {
    case 'span':return cell(16*TS,24*TS,1);
    case 'plant': o = near(s.props.filter((q) => q.k === 'spire' && !q.on)); break;
    case 'targets': { o = near(s.props.filter((q) => q.k === 'target')); if (o) return cell(o.x, o.y, 1); break; }
    case 'demolition':
    case 'rescue':
      o = near(s.props.filter((q) => q.k === 'cap' && q.s === 'vip'));
      if (!o && s.goal === 'demolition') o = s.props.find(q => q.k === 'booth' && !q.on);
      break;
    case 'keys': o = s.props.filter((q) => q.k === 'key').sort((a, b) => a.n - b.n)[0]; break;
    case 'nests': { o = near(s.ents.filter((e) => e.k === 'nest')); if (o) return cell(o.x, o.y, 4); break; }
    case 'hunt': { o = near(s.ents.filter((e) => e.mark && e.hp > 0 && !e.held)); if (o) return cell(o.x, o.y, 4); break; }
    case 'escort': { const c = s.props.find((q) => q.k === 'cart'); if (c) { const f = s.ents.find((e) => e.hp > 0 && Math.abs(e.x - c.x) < 36 && Math.abs(e.y - c.y) < 26); return f && c.vx < 0.1 ? cell(f.x, f.y) : cell(c.x - 26, c.y); } break; }
    case 'survive': return cell(s.sx, s.sy);
    case 'boss': { const e = near(s.ents.filter((q) => ENEMIES[q.k].boss)); if (e) { if (!s.bossOn) return cell(e.x - 200, s.cpy, 1); const away = Math.abs(e.x - p.x), hw = ENEMIES[e.k].w / 2; if (away > hw + 45 && away < 215 && p.y < s.cpy + 20) return cell(p.x, p.y, 1); const by = ENEMIES[e.k].move === 'ground' ? Math.min(e.y, s.cpy) : s.cpy; const d = sign(p.x - e.x) || -1; let tx = e.x + d * (ENEMIES[e.k].w / 2 + 84); if (tx < 60 || tx > s.W * TS - 60) tx = e.x - d * (ENEMIES[e.k].w / 2 + 84); return cell(tx, by, 1); } break; }
  }
  return o ? cell(o.x, o.y) : cell(s.ex, s.ey);
}

export function botInput(s: State, slot: number, m: BotMem): number {
  const p = s.players[slot];
  if (s.phase === 'cut') return s.tick % 20 === 0 ? B.SKIP : 0;
  if (s.phase === 'won') return s.tick % 20 === 0 ? B.JUMP : 0;
  if (!p.on || !p.alive || p.out) return 0;
  let inp = 0;
  const cx = Math.floor(p.x / TS), cy = Math.floor((p.y - 1) / TS), cell = cy * s.W + cx;

  // Threat response.
  let foe: State['ents'][number] | undefined, fd = 1e9;
  for (const e of s.ents) {
    const d = ENEMIES[e.k]; if (e.hp <= 0 || e.down > 0 || e.k === 'dummy') continue;
    const dx = Math.abs(e.x - p.x), g = p.y - 7;
    if (dx < (d.boss ? 260 : 190) && g > e.y - d.h - 3 && g < e.y + 3 && dx < fd && (dx < 30 || los(s, p.x, g, e.x, g))) { fd = dx; foe = e; }
  }
  const tgt = s.props.find((o) => o.k === 'target' && Math.abs(o.x - p.x) < 110 && p.y - 7 > o.y - o.h && p.y - 7 < o.y);

  // Navigation.
  const [gx, gy, reach] = target(s, p, m), gk = gy * s.W + gx;
  if (cell !== m.cell) { m.cell = cell; m.stuck = 0; } else m.stuck++;
  const settled = p.ground || p.climb || p.wall !== 0;
  const og = m.goal % s.W, moved = m.goal < 0 || Math.abs(og - gx) + Math.abs((m.goal - og) / s.W - gy) > 2;
  // A passenger on a train is still the same goal, or a bot stuck on debris would never notice.
  const changed = s.goal === 'rescue' && s.plats.some((q) => q.k === 'rail') ? Math.abs(m.gkey % s.W - gx) > 16 : Math.abs(m.gkey - gk) > 3;
  if (settled && (!m.path || s.tick - m.at > (s.goal === 'boss' ? 60 : 240) || moved)) { m.path = plan(s, cx, cy, gx, gy, reach, m.salt);
    const n = m.path ? m.path.length : 9999; if (n < m.best - 3 || changed) { m.best = n; m.bestAt = s.tick; m.gkey = gk; } else if (s.tick - m.bestAt > 900) { m.salt = (m.salt * 31 + 17) & 0xffff; m.best = n; m.bestAt = s.tick; if (s.goal !== 'survive' || s.goalDone) { m.wig = 90; m.wigD = sign((gk % s.W) - (cell % s.W)) || 1; m.path = null; } } m.i = 0; m.at = s.tick; m.goal = gk; if (!m.path && m.wig <= 0) m.fail++; }
  const arrived = Math.abs(cx - gx) <= reach && Math.abs(cy - gy) <= 1;
  const plat = p.plat ? s.plats.find((q) => q.id === p.plat) : undefined;
  // A railway rescue moves with the carriage. Walk off once the passenger is safe.
  if(plat?.k==='rail'&&s.goal==='rescue'&&Math.abs(gx*TS-plat.x)>plat.w/2+32)return (gx*TS>p.x?B.R:B.L)|B.FIRE;
  // Bouncing on a cap never settles, so the route goes stale. Walk off it and think again.
  if (m.path && m.wig <= 0 && s.tick - m.at > 420 && !plat && p.alive) { m.wig = 60; m.wigD = roll(m) < 0.6 ? sign(gx - cx) || 1 : -(sign(gx - cx) || 1); m.path = null; m.at = s.tick; }
  if (m.wig > 0) {
    m.wig--; inp |= m.wigD > 0 ? B.R : B.L; if (m.wig % 14 < 9) inp |= B.JUMP; if (m.wig % 18 === 0) inp |= B.MELEE; if (roll(m) < (m.wig > 40 ? 0.8 : 0.3)) inp |= B.FIRE;
  } else if (m.stuck > 110 && !(arrived || plat || s.goal === 'survive' || (s.goal === 'escort' && !s.goalDone && s.props.some((o) => o.k === 'cart' && o.on)))) { m.stuck = 0; m.wig = 26 + Math.floor(roll(m) * 26); m.wigD = roll(m) < 0.5 ? -1 : 1; m.path = null; }
  else if (m.path && !(arrived && s.goal !== 'boss' && Math.abs(p.x - gx * TS - 8) < 8)) {
    const path = m.path;
    let bk = Math.max(0, m.i), bq = 1e9;
    for (let k = bk; k < Math.min(path.length, m.i + 11); k++) { const x = path[k] % s.W, y = (path[k] - x) / s.W, q = Math.abs(x - cx) + Math.abs(y - cy); if (q <= bq) { bq = q; bk = k; } }
    m.i = bq === 0 ? bk : bk - 1;
    if (bq > 3 && settled && s.tick - m.at > 20) m.path = null;
    const at = (k: number) => { const c = path[Math.min(path.length - 1, k)], x = c % s.W; return [x, (c - x) / s.W]; };
    const [nx, ny] = at(m.i + 1), [n2, ny2] = at(m.i + 2), [n3, ny3] = at(m.i + 3);
    let dir = sign(nx - cx);
    // Mid-air: aim at the next node that gives footing or a wall to grab, and hold the jump until close.
    const flying = !p.ground && !p.climb && !p.wall;
    if (flying) {
      let X = nx, Y = ny, side = 0, air = true;
      const foot = (x: number, y: number) => { const b = tileAt(s, x, y + 1); return MATS[b].solid || b === T.PLANK || b === T.LADDER || onAny(s, x, y) || MATS[tileAt(s, x, y)].climb === true; };
      // A hop starts before the gap does: skip the footing on this side of it.
      for (let k = Math.max(0, m.i); k < Math.min(path.length, m.i + 5); k++) { const [x, y] = at(k); if (!foot(x, y)) { air = false; break; } }
      for (let k = Math.max(0, m.i); k < Math.min(path.length, m.i + 24); k++) {
        const [x, y] = at(k), f = foot(x, y);
        X = x; Y = y; if (!f) air = true;
        if (k > m.i && f && air) break;
        const wl = MATS[tileAt(s, x - 1, y)].solid, wr = MATS[tileAt(s, x + 1, y)].solid, w = wl && wr ? (p.x < x * TS + 8 ? -1 : 1) : wl ? -1 : wr ? 1 : 0, [, y2] = at(k + 1);
        if (w && y2 < y && y <= cy + 1) { side = w; break; }
        if (MATS[tileAt(s, x, y)].solid) break;
      }
      let dx = X * TS + 8 - p.x;
      const car = s.plats.find((q) => q.y > p.y - 4 && q.y - p.y < 110 && Math.abs(q.x - p.x) < q.w / 2 + 46 && onPath(q, X * TS + 8, q.y));
      if (car && p.vy > -1 && !solidPx(s, X * TS + 8, Y * TS + TS + 4)) dx = Math.abs(car.x - p.x) > 8 ? car.x - p.x : 0;
      if (Math.abs(dx) > 3) inp |= dx > 0 ? B.R : B.L; else if (side) inp |= side > 0 ? B.R : B.L;
      if (p.prev & B.JUMP && p.vy < 0 && (Math.abs(dx) > 20 || Y < cy)) inp |= B.JUMP;
      const free = !solidPx(s, p.x - 10, p.y - 6) && !solidPx(s, p.x + 10, p.y - 6);
      if (free && p.vy > 0.5 && Math.abs(dx) > 40 && !(p.prev & B.JUMP)) inp |= B.JUMP; // Spends a double jump, dash or glide if the hero has one.
      else if (p.vy > 0.5 && p.prev & B.JUMP && Math.abs(dx) > 8) inp |= B.JUMP;
      if (!car && Math.abs(dx) < 4 && s.ents.some((e) => ENEMIES[e.k].fly && Math.abs(e.x - p.x) < 170 && Math.abs(e.y - p.y) < 30)) inp |= B.FIRE;
      if (Math.abs(dx) > 8 && MATS[tileAt(s, cx + sign(dx), cy)].solid) inp |= B.FIRE;
      // A blast can leave the bottom rungs out of reach of a single jump.
      // Catch the remaining ladder in mid-air, using the flip at the apex if needed.
      if (nx === cx && ny < cy && p.mech <= 0) {
        const rung = Math.floor((p.y - 5) / TS);
        const here = tileAt(s, cx, rung);
        if (here === T.LADDER && tileAt(s, cx, rung + 1) === T.AIR) {
          inp = B.U;
        } else if (here === T.AIR && (tileAt(s, cx, rung - 1) === T.LADDER || tileAt(s, cx, rung - 2) === T.LADDER)) {
          inp = B.U;
          if (p.vy < 0 ? p.prev & B.JUMP : !p.air && !(p.prev & B.JUMP)) inp |= B.JUMP;
        }
      }
      dir = 0;
    }
    // Lift handling.
    const need = s.plats.find((q) => { if (plat === q) return false; for (let k = m.i + 1; k < m.i + 4; k++) { const [x, y] = at(k); if (!MATS[tileAt(s, x, y + 1)].solid && tileAt(s, x, y + 1) !== T.PLANK && onPath(q, x * TS + 8, y * TS + TS)) return true; } return false; });
    if (need && p.ground && !plat && !(Math.abs(need.x - p.x) < need.w / 2 + 34 && Math.abs(need.y - p.y) < 40 && (need.wait > 12 || need.vx * (need.x - p.x) <= 0))) dir = 0;
    else if (plat) {
      const fin = at(path.length - 1), far = (x: number, y: number) => Math.abs(x - fin[0] * TS) + Math.abs(y - fin[1] * TS);
      const bEnd = far(plat.bx, plat.by) < far(plat.ax, plat.ay), ex = bEnd ? plat.bx : plat.ax, ey = bEnd ? plat.by : plat.ay;
      if (Math.abs(plat.x - ex) + Math.abs(plat.y - ey) > 6) { const o = plat.x - p.x; inp |= Math.abs(o) > 6 ? (o > 0 ? B.R : B.L) : 0; if (foe && Math.abs(o) < 14) { inp |= B.FIRE; if (sign(foe.x - p.x) !== p.face) inp = (inp & ~3) | (foe.x > p.x ? B.R : B.L); } return inp; }
    }
    // Kick off a wall when the route leads away from it over open air.
    const kick = p.wall !== 0 && nx !== cx && sign(nx - cx) === -p.wall && !MATS[tileAt(s, nx, cy)].solid && !MATS[tileAt(s, nx, cy + 1)].solid;
    if (kick) { inp |= p.prev & B.JUMP ? (p.wall > 0 ? B.R : B.L) : (p.wall > 0 ? B.L : B.R) | B.JUMP; }
    else if (!flying && (!need || dir !== 0)) {
      const ladder = MATS[tileAt(s, cx, cy)].climb;
      if (ny < cy || (ny === cy && ny2 < cy && n2 !== cx) || (!p.ground && !p.climb && Math.min(ny2, ny3) < cy && !(ny === cy && nx !== cx && (MATS[tileAt(s, nx, cy)].solid || MATS[tileAt(s, nx, cy + 1)].solid)))) {
        // Going up.
        const above = MATS[tileAt(s, cx, cy - 1)];
        if (ladder && nx === cx) {
          inp |= B.U;
          if (Math.abs(p.x - cx * TS - 8) > 3) inp |= p.x < cx * TS + 8 ? B.R : B.L;
          if (p.climb && tileAt(s, cx, cy - 1) === T.PLANK) inp |= B.JUMP;
        }
        else if (above.solid && nx === cx) { if (s.tick % 18 === 0) inp |= B.MELEE; inp |= B.U; if (!p.ground) { const w = solidPx(s, p.x - 8, p.y - 6) ? B.L : solidPx(s, p.x + 8, p.y - 6) ? B.R : 0; inp |= w; if (w) inp |= p.vy > 0.5 ? B.JUMP : 0; } }
        else {
          const near = (x: number) => solidPx(s, x, cy * TS + 10) || solidPx(s, x, cy * TS - 6), wl = near(cx * TS - 4), wr = near(cx * TS + TS + 4);
          const side = nx !== cx ? sign(nx - cx) : wl && wr ? p.wall || (p.x < cx * TS + 8 ? -1 : 1) : wl ? -1 : wr ? 1 : sign(n2 - cx) || sign(n3 - cx);
          if (side) inp |= side > 0 ? B.R : B.L;
          if (p.ground || p.coyote > 0) { if (!(p.prev & B.JUMP)) inp |= B.JUMP; } else if (s.tick % 14 || !p.wall) inp |= B.JUMP;
          if (!p.ground && !p.wall && p.vy > 1 && solidPx(s, p.x + p.face * 12, p.y - 6) && !(p.prev & B.JUMP)) inp |= B.JUMP;
        }
      } else if (ny > cy) {
        // Going down.
        const below = tileAt(s, nx, cy + 1);
        const off = p.x - (nx * TS + 8);
        if (Math.abs(off) > 3) inp |= off > 0 ? B.L : B.R;
        if (below === T.PLANK) { inp |= B.D; if (!(p.prev & B.JUMP) && p.ground) inp |= B.JUMP; }
        else if (MATS[below].solid && Math.abs(off) < 6) { inp |= B.D; if (s.tick % 18 === 0) inp |= B.MELEE; }
        else if (MATS[below].climb || ladder) inp |= B.D;
      } else if (dir) {
        inp |= dir > 0 ? B.R : B.L;
        const ahead = MATS[tileAt(s, cx + dir, cy)], sill = !p.ground && !ahead.solid && MATS[tileAt(s, cx + dir, cy + 1)].solid && Math.abs(nx - cx) <= 1;
        if (ahead.solid) { if (s.tick % 3 !== 0) inp |= B.FIRE; if (s.tick % 18 === 0) inp |= B.MELEE; if (!p.ground && !p.climb && p.y > cy * TS + 13) inp |= B.U; }
        // Gap ahead: jump at the lip and hold.
        const fx = Math.floor((p.x + dir * 9) / TS), gap = !MATS[tileAt(s, fx, cy + 1)].solid && tileAt(s, fx, cy + 1) !== T.PLANK && !onAny(s, fx, cy);
        const lead = Math.max(...[2, 3, 4, 5, 6].map((k) => { const [x, y] = at(m.i + k); return y <= cy + 2 ? Math.abs(x - cx) : 0; }));
        if (gap && p.ground && lead >= 2 && !ahead.solid) inp |= p.prev & B.JUMP ? 0 : B.JUMP;
        else if (!sill && !p.ground && !p.climb && (p.vy < 0 || ny2 <= cy) && !ahead.solid) { if (!p.wall && (p.prev & B.JUMP || p.vy > 0)) inp |= p.vy < 2 ? B.JUMP : 0; }
        if (ladder && p.climb && !gap) inp |= 0;
      }
    }
  } else if (arrived && Math.abs(p.x - gx * TS - 8) > 5 && p.ground) inp |= p.x < gx * TS + 8 ? B.R : B.L;

  // Combat on top of movement.
  if (s.tick % 17 === 3 && s.ents.some((e) => e.hp > 0 && Math.abs(e.x - p.x) < 20 && e.y < p.y - 10 && p.y - e.y < 46)) inp |= B.MELEE | B.U;
  if (s.tick % 17 === 0 && s.ents.some((e) => e.hp > 0 && ENEMIES[e.k].contact && Math.abs(e.x - p.x) < 30 && Math.abs(e.y - p.y) < 22)) { inp |= B.MELEE; }
  if (foe) {
    const d = sign(foe.x - p.x) || 1, def = ENEMIES[foe.k];
    const hold = s.chK ? false : fd < 150 || def.boss;
    if (p.face === d) { inp |= B.FIRE; if (fd < 28 + def.w / 2 && s.tick % 17 === 0) inp |= B.MELEE; }
    if ((hold || s.tick % 10 < 2) && m.wig <= 0 && p.ground && (p.face !== d || (!def.boss && fd < 90))) { inp &= ~(B.L | B.R); if (p.face !== d) inp |= d > 0 ? B.R : B.L; else if (fd < 46 && def.contact) inp |= d > 0 ? B.L : B.R; }
    if (p.spec > 0 && fd < 130 && (def.hp > 7 || def.boss) && roll(m) < 0.02) inp |= B.SPEC;
  } else if (!s.chK && !s.bossOn && m.wig <= 0 && p.ground && s.ents.some((e) => ENEMIES[e.k].fly && e.al > 0 && Math.abs(e.x - p.x) < 170 && e.y < p.y && p.y - e.y < 70)) {
    const e = s.ents.find((q) => ENEMIES[q.k].fly && q.al > 0 && Math.abs(q.x - p.x) < 170 && q.y < p.y && p.y - q.y < 70)!, d = sign(e.x - p.x) || 1;
    inp = (inp & ~(B.L | B.R)) | B.FIRE; if (p.face !== d) inp |= d > 0 ? B.R : B.L; else if (!(p.prev & B.JUMP)) inp |= B.JUMP;
  } else if (s.bossOn && m.wig <= 0) {
    const b = s.ents.find((e) => ENEMIES[e.k].boss && Math.abs(e.x - p.x) < 270);
    if (b) { const d = sign(b.x - p.x) || 1; if (p.face !== d && p.ground) inp = (inp & ~3) | (d > 0 ? B.R : B.L); else if (p.face === d) inp |= B.FIRE; if (p.ground && s.tick % 30 < 16 && b.y - ENEMIES[b.k].h / 2 < p.y - 10) inp |= s.tick % 30 === 0 || p.prev & B.JUMP ? B.JUMP : 0; else if (!p.ground && p.vy < 0) inp |= B.JUMP; }
  } else if (tgt && m.wig <= 0) { const d = sign(tgt.x - p.x); if (p.face !== d) inp = (inp & ~3) | (d > 0 ? B.R : B.L); else inp |= B.FIRE; if (s.goal === 'targets') inp &= ~(p.face === d ? 3 : 0); }
  for (const q of s.shots) if (q.own < 0 && Math.abs(q.x - p.x) < 44 && Math.abs(q.y - p.y + 7) < 16 && sign(q.vx) === sign(p.x - q.x) && p.ground && roll(m) < 0.35) inp |= p.prev & B.JUMP ? 0 : B.JUMP;
  for (const o of s.props) if (o.k === 'ray' && Math.abs(o.x - p.x) < 26) inp = (inp & ~3) | (p.x < o.x && p.x > 60 ? B.L : B.R);
  if(s.goal==='span'&&!s.goalDone&&p.ground&&Math.abs(p.x-16*TS)<124){
    const d=p.x<16*TS+8?1:-1;
    if(p.face!==d)return d===1?B.R:B.L;
    return p.toolT?0:B.TAUNT|B.SPEC
  }
  if (s.goal === 'demolition' && !s.goalDone) {
    const booth = s.props.find(o => o.k === 'booth' && !o.on);
    if (booth) {
      const dir = sign(booth.x - p.x), toward = dir > 0 ? B.R : B.L;
      if (s.props.some(o => o.k === 'cap' && o.s === 'vip')) {
        // A saw fired through the guard house can cut both tower feet before the rescue.
        if (p.face === dir && (inp & B.FIRE)) inp = (inp & ~B.FIRE) | toward | (p.melT ? 0 : B.MELEE);
      } else if (p.ground && Math.abs(p.y - booth.y) < TS && Math.abs(booth.x - p.x) < 8 * TS) {
        // Cut the feet from outside the drop zone.
        inp = p.face === dir ? B.FIRE : toward;
      }
    }
  }
  // Structures going over: run past the base, or off to the side it is not falling to.
  for (const g of s.groups) if (g.tip && g.ang < 200) { const far = (g.y1 - g.y0 + 3) * TS, d = (p.x - g.px) * g.tip; if (d > -30 && d < far && Math.abs(p.y - g.py - g.off) < 90) inp = (inp & ~(B.L | B.R)) | ((d < far * 0.45) === (g.tip > 0) ? B.L : B.R); }
  for (const o of s.props) if (o.k === 'load' && o.on && Math.abs(o.x - p.x) < 28 && o.y < p.y) inp = (inp & ~(B.L | B.R)) | (p.x < o.x ? B.L : B.R); else if (o.k === 'tank' && o.on && Math.abs(o.x - p.x) < 100 && Math.abs(o.y - p.y) < 70) inp = (inp & ~(B.L | B.R)) | (p.x < o.x ? B.L : B.R);
  for (const g of s.groups) if (!g.tip && g.cells.length > 12 && (g.x0 - 0.5) * TS < p.x && (g.x1 + 1.5) * TS > p.x && g.y1 * TS + g.off < p.y && p.y - g.y1 * TS - g.off < 150) inp = (inp & ~(B.L | B.R)) | (p.x - g.x0 * TS < (g.x1 + 1) * TS - p.x ? B.L : B.R);
  // Wait for gates and trains.
  if (inp & (B.L | B.R) && p.ground) { const d = inp & B.R ? 1 : -1; for (const o of s.props) if (o.k === 'laser' && Math.abs(o.y - p.y) < o.h && (o.x - p.x) * d > 0 && Math.abs(o.x - p.x) < 26) { const c = hazardPhase(s, o); if (o.on || c > o.n - 30) inp &= ~3; } }
  if (p.jet > 0 && p.ground) inp &= ~0;
  return inp;
}
const onPath = (q: State['plats'][number], x: number, y: number): boolean => { const dx = q.bx - q.ax, dy = q.by - q.ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - q.ax) * dx + (y - q.ay) * dy) / l)); return Math.abs(q.ax + dx * t - x) < q.w / 2 && Math.abs(q.ay + dy * t - y) < 20; };
const onAny = (s: State, x: number, y: number): boolean => s.plats.some((q) => Math.abs(q.x - x * TS - 8) < q.w / 2 && Math.abs(q.y - (y + 1) * TS) < 14);
