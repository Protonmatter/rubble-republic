import { B, emit, type State, type Player, type Prop } from './state.ts';
import { T, MATS } from './tiles.ts';
import { ENEMIES } from '../content/enemies.ts';
import { damageTile, ignite, solidPx } from './world.ts';
import { shoot, hitProp, hurtEnemy } from './combat.ts';

export const choices: Record<string, string> = {
  mags: 'Shaped charge / narrow forward breach',
  ton: 'Focus salvo / straight rockets',
  sparks: 'Conduit / stun along steel',
  fuse: 'Firebreak / low burning lane',
  vega: 'Ripple / three staggered charges',
  hook: 'Tow line / short shared pull',
  whisper: 'Decoy / shorter cloak',
  doc: 'Rescue pod / distant short shield',
  jill: 'Fault line / surface quake',
  pigeon: 'Pinpoint / narrow airstrike',
  unit: 'Time pocket / local slow',
  intern: 'Double shift / two short sprints',
  bruno: 'Scrap wall / pull into a pile',
  connie: 'Repair / harden nearby cover',
  redline: 'Ferry / lift willing teammate',
  inspector: 'Track / reveal one target',
  pip: 'Stairway / sloped planks',
  etta: 'Side bore / horizontal tunnel',
};
const metal = (o: Prop) => ['tank', 'roller', 'gas'].includes(o.k);
function field(s: State, p: Player, k: string, x: number, y: number, t: number) {
  const prev = s.props.find((o) => o.k === k && o.by === p.slot);
  if (prev) {
    Object.assign(prev, { x, y, t, hp: 1 });
    return prev;
  }
  const o: Prop = {
    id: s.nid++,
    k,
    x,
    y,
    t,
    by: p.slot,
    w: 16,
    h: 16,
    hp: 1,
    n: p.slot,
    vx: 0,
    vy: 0,
    plat: 0,
    ground: true,
    s: '',
    on: true,
  };
  s.props.push(o);
  return o;
}
function scan(s: State, p: Player, reach: number, time: number) {
  const e = s.ents
    .filter(
      (e) => e.hp > 0 && (e.x - p.x) * p.face >= 0 && Math.abs(e.x - p.x) < reach && Math.abs(e.y - p.y) < 70,
    )
    .sort((a, b) => Number(b.cloak) - Number(a.cloak) || Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (e) e.visible = time;
  for (const o of s.props)
    if (['target', 'laser', 'gate', 'load', 'switch'].includes(o.k) && Math.abs(o.x - p.x) < reach)
      o.visible = 120;
}
export function braceAt(s: State, p: Player, n: number) {
  const o = field(s, p, 'brace', (n % s.W) * 16 + 8, Math.floor(n / s.W) * 16 + 8, 360);
  o.n = n;
  emit(s, 'clang', p.x, p.y);
}
// Returns true for tools that spend the shot entirely on a material interaction.
export function materialShot(s: State, p: Player, id: string, alt: boolean) {
  if (!['spray', 'coil', 'grout', 'bow', 'seam', 'foam', 'flare'].includes(id)) return false;
  const x = p.x,
    y = p.y - 8,
    f = p.face,
    ty = Math.floor(y / 16),
    tx = Math.floor(x / 16);
  const ahead = (X: number, Y: number) => (X - x) * f >= 0 && (X - x) * f < 145 && Math.abs(Y - y) < 30;
  if (id === 'foam' || id === 'flare') {
    let X = x;
    for (let j = 1; j <= 12; j++) {
      const u = x + f * j * 8;
      if (u < 8 || u >= s.W * 16 - 8 || solidPx(s, u, y)) break;
      X = u;
    }
    field(s, p, id, X, y + (id === 'foam' ? 12 : -12), id === 'foam' ? 240 : 170);
    return true;
  }
  // The Grout Pump works on walls from the belt. Its normal shot is always a real one.
  if (id === 'seam' || (id === 'grout' && alt)) {
    for (let j = 1; j < 10; j++) {
      const X = tx + j * f;
      if (X < 0 || X >= s.W) break;
      const n = ty * s.W + X,
        k = s.t[n];
      if (!k) continue;
      if (id === 'grout') {
        if (
          MATS[k].solid &&
          MATS[k].hp < 255 &&
          !s.props.some((o) => o.k === 'brace' && o.by === p.slot)
        ) {
          braceAt(s, p, n);
          return true;
        }
        if (k === T.CONCRETE || k === T.GRATE) {
          s.hp[n] = Math.min(MATS[k].hp * 2, s.hp[n] + 3);
          emit(s, 'clang', X * 16, y);
          return true;
        }
        break;
      }
      if (MATS[k].hp === 255) break;
      for (let i = 0; i < (alt ? 6 : 4) && X + f * i >= 0 && X + f * i < s.W && s.t[n + f * i] === k; i++)
        damageTile(s, X + f * i, ty, 30, 'crush', p.slot);
      break;
    }
    if (id === 'seam') {
      emit(s, 'spark', x + f * 36, y);
      return true;
    }
  }
  if (id === 'grout') {
    const leak = s.props.find((o) => o.k === 'leak' && ahead(o.x, o.y));
    if (leak) leak.t = 180;
  }
  if (id === 'spray') {
    const flame = s.fires.findIndex((o) => ahead(o.x * 16, o.y * 16));
    if (flame !== -1) s.fires.splice(flame, 1);
    for (const o of s.props) if (metal(o) && ahead(o.x, o.y)) o.vx = f * (alt ? 5 : 2);
    if (alt) p.vx *= 0.3;
    emit(s, 'splash', x + f * 12, y);
  }
  if (id === 'coil') {
    const old = s.props.find((o) => o.id === p.tag && o.hp > 0 && metal(o) && Math.abs(o.x - x) < 240);
    const next = s.props.find((o) => o !== old && metal(o) && ahead(o.x, o.y));
    if (old && (next || alt)) {
      old.vx = alt ? f * 6 : Math.sign(next!.x - old.x) * 4;
      if (next && !alt) next.vx = -old.vx;
      p.tag = 0;
    } else if (next) {
      next.visible = 100;
      p.tag = next.id;
    }
  }
  if (id === 'bow') {
    scan(s, p, alt ? 320 : 180, 120);
    return alt;
  }
  return false;
}

export function specialist(s: State, p: Player) {
  const { face: f, x, y, slot } = p,
    tx = Math.floor(x / 16),
    ty = Math.floor((y - 1) / 16);
  const near = (X: number, Y: number, r = 150) => Math.hypot(X - x, Y - y) < r;
  const lane = (X: number, Y: number) => (X - x) * f >= 0 && (X - x) * f < 125 && Math.abs(Y - y) < 32;
  switch (p.hero) {
    case 'mags':
    case 'etta': {
      for (let n = 1; n <= (p.hero === 'etta' ? 8 : 5); n++) {
        const w = p.hero === 'etta' ? 1 : Math.floor(n / 2);
        if (s.t[ty * s.W + tx + n * f] === T.BEDROCK) break;
        for (let j = -w; j <= w; j++) damageTile(s, tx + f * n, ty + j, 21, 'crush', slot);
      }
      if (p.hero === 'mags') s.blasts.push({ x: x + f * 55, y: y - 10, d: 12, r: 27, own: slot, t: 3 });
      break;
    }
    case 'ton':
      for (let j = 0; j < 6; j++) {
        const i = s.shots.length;
        shoot(s, 'rocketlet', x, y - 9, f * (4 + j * 0.4), 0, slot);
        if (s.shots[i]) s.shots[i].linear = true;
      }
      break;
    case 'sparks': {
      const q: number[] = [],
        seen = new Set<number>();
      for (let i = 0; i < Math.min(10, s.W); i++)
        for (const h of [-1, 0, 1]) {
          const n = (ty + h) * s.W + tx + f * i;
          if (s.t[n] === T.STEEL) q.push(n);
        }
      for (let i = 0; i < q.length && seen.size < 96; i++) {
        const n = q[i];
        if (seen.has(n)) continue;
        seen.add(n);
        for (const d of [1, -1, s.W, -s.W]) if (s.t[n + d] === T.STEEL && !seen.has(n + d)) q.push(n + d);
        emit(s, 'spark', (n % s.W) * 16 + 8, Math.floor(n / s.W) * 16 + 8);
      }
      for (const e of s.ents)
        if (
          lane(e.x, e.y) ||
          [...seen].some((n) => Math.hypot((n % s.W) * 16 - e.x, Math.floor(n / s.W) * 16 - e.y) < 46)
        ) {
          e.stun = 80;
          hurtEnemy(s, e, 6, 'shock', slot, f);
        }
      emit(s, 'emp', x, y);
      break;
    }
    case 'fuse':
      for (let i = 0; i < 9; i++) {
        const X = tx + f * i;
        ignite(s, X, ty, slot);
        if (i % 3 === 1) shoot(s, 'molotov', x + f * i * 16, y - 4, f, 1, slot);
      }
      break;
    case 'vega':
      for (let i = 0; i < 3; i++) {
        const n = s.shots.length;
        shoot(s, 'sticky', x, y - 9, f * (3 + i), -1.6, slot, 0.6);
        if (s.shots[n]) s.shots[n].life = 35 + i * 22;
      }
      break;
    case 'hook':
      field(s, p, 'tow', x, y, 180).n = f;
      p.vx = f * 6;
      p.vy = -5;
      break;
    case 'whisper':
      p.cloak = 145;
      field(s, p, 'decoy', x, y, 140);
      break;
    case 'doc': {
      const m =
        s.players.find((q) => q.on && q !== p && !q.out && !q.alive && q.lives <= 0) ??
        s.players.find((q) => q.on && q !== p && !q.out);
      field(s, p, 'dome', m?.x ?? x + f * 90, m?.y ?? y, 210);
      if (m && !m.alive && m.lives <= 0) {
        m.lives++;
        m.deadT = 0;
        s.revives++;
      }
      break;
    }
    case 'jill':
      for (let j = 1; j <= 8; j++) damageTile(s, tx + j * f, ty + 1, 10, 'crush', slot);
      for (const e of s.ents) if (lane(e.x, e.y)) hurtEnemy(s, e, 14, 'crush', slot, f);
      emit(s, 'quake', x, y);
      break;
    case 'pigeon':
      for (let i = 0; i < 5; i++)
        shoot(s, 'airbomb', x + f * (92 + i * 7), Math.max(-24, y - 190 - i * 9), 0, 3, slot);
      break;
    case 'unit':
      field(s, p, 'pocket', x, y, 360);
      break;
    case 'intern':
      p.rush = 65;
      p.secondRush = 110;
      p.inv = Math.max(p.inv, 20);
      break;
    case 'bruno':
      for (const o of s.props)
        if (metal(o) && near(o.x, o.y)) {
          o.vx = Math.sign(x + f * 26 - o.x) * 4;
          o.towX = x + f * 26;
        }
      break;
    case 'connie':
      for (let j = -5; j <= 4; j++)
        for (let i = -9; i <= 9; i++) {
          const n = (ty + j) * s.W + tx + i,
            k = s.t[n];
          if (k === T.CONCRETE || k === T.GRATE || k === T.PLANK) s.hp[n] = MATS[k].hp * 3;
        }
      break;
    case 'redline':
      for (const q of s.players)
        if (q.on && q.alive && !q.out && near(q.x, q.y, 48) && (p === q || q.prev & B.U)) {
          q.vy = -6;
          q.vx = f * 4;
          q.ground = false;
        }
      s.fires = s.fires.filter((o) => !near(o.x * 16, o.y * 16, 46));
      emit(s, 'splash', x, y);
      break;
    case 'inspector':
      scan(s, p, 400, 420);
      break;
    case 'pip':
      for (let j = 1; j <= 4; j++) {
        const X = tx + j * f,
          n = (ty + 1 - Math.floor(j / 2)) * s.W + X;
        if (X > 0 && X < s.W && s.t[n] === 0) {
          s.t[n] = T.PLANK;
          s.hp[n] = 2;
        }
      }
      break;
  }
  emit(s, 'variant', x, y - 20, { s: choices[p.hero].split(' /')[0].toUpperCase() });
  emit(s, 'clang', x, y);
}

export function stepGear(s: State) {
  for (const o of s.props) {
    if (o.visible) o.visible--;
    if (o.towX !== undefined) {
      const dx = o.towX - o.x;
      o.vx = Math.sign(dx) * Math.min(Math.abs(dx), 4);
      if (Math.abs(dx) < 5) {
        delete o.towX;
        o.vx = 0;
      }
    }
    if (!['foam', 'flare', 'pocket', 'tow', 'decoy'].includes(o.k)) continue;
    if (--o.t <= 0) {
      o.hp = 0;
      continue;
    }
    for (const p of s.players)
      if (p.on && p.alive && !p.out && Math.abs(p.x - o.x) < 31 && Math.abs(p.y - o.y) < 10) {
        if (o.k === 'foam' && p.vy >= 0) {
          p.y = o.y;
          p.vy = -5.6;
          p.inv = Math.max(p.inv, 12);
        }
        if (o.k === 'tow' && p.prev & B.U) {
          p.vx = o.n * 7;
          p.vy = -5;
        }
      }
    if (o.k === 'foam')
      for (const q of s.props)
        if (q.k === 'crate' && Math.abs(q.x - o.x) < 30 && Math.abs(q.y - o.y) < 10 && q.vy > 0) q.vy = -3;
  }
}
