import { enemyScale, MOD } from '../content/break.ts';
import { FORMER_CREW, releaseLoad } from '../content/contracts.ts';
import { gameplayTick } from './state.ts';
// Damage rules, explosions and projectiles. See RR-0001 section 4.
import { TS, len, sign, rnd, clamp, icos, isin } from './math.ts';
import { MATS, T } from './tiles.ts';
import { emit, freeze, type Enemy, type Player, type Prop, type State } from './state.ts';
import { blastTiles, damageTile, ignite, scare, solidPx, tileAt } from './world.ts';
import { SHOTS, type Dmg } from '../content/weapons.ts';
import { HERO } from '../content/heroes.ts';
import { ENEMIES } from '../content/enemies.ts';

/** Owner of a panicked shot. It hurts anyone. */
export const WILD = -3;
/** Props that react to shots and blasts. */
export const SHOOTABLE = new Set(['clamp','ticket','coupler','barrel', 'gas', 'target', 'crate', 'load', 'tank', 'roller']);
export const PW = 10, PH = 15, MW = 18, MH = 28;
export const pw = (p: Player): number => (p.mech > 0 ? MW : PW);
export const ph = (p: Player): number => (p.mech > 0 ? MH : PH);
export const has = (p: Player, pas: string): boolean => HERO[p.hero].pas === pas;

export function shoot(s: State, k: string, x: number, y: number, vx: number, vy: number, own: number, mul = 1): void {
  if (s.shots.length > 260) return;
  s.shots.push({ id: s.nid++, k, x, y, vx, vy, life: SHOTS[k].life, own, mul, hits: 0, last: 0, bn: SHOTS[k].bounce ?? 0, stuck: false, ang: 0 });
}
/** Fires at a target point with a fixed speed. */
export function aim(s: State, k: string, x: number, y: number, tx: number, ty: number, spread = 0): void {
  const d = SHOTS[k], dx = tx - x, dy = ty - y, q = Math.max(1, len(dx, dy));
  let vx = (dx / q) * d.spd, vy = (dy / q) * d.spd;
  if (d.g) { const t = clamp(Math.abs(dx) / d.spd, 14, 70); vx = dx / t; vy = dy / t - 0.5 * d.g * t; const v = len(vx, vy), m = d.spd * 1.7; if (v > m) { vx *= m / v; vy *= m / v; } }
  if (spread) { vx += (rnd(s) - 0.5) * spread; vy += (rnd(s) - 0.5) * spread; }
  shoot(s, k, x, y, vx, vy, -1);
}

export function hurtEnemy(s: State, e: Enemy, dmg: number, type: Dmg, own: number, dir: number): void {
  const def = ENEMIES[e.k];
  if (e.hp <= 0 || e.down > 0) return;
  let d = dmg * (def.res?.[type] ?? 1);
  if(e.k==='baron')d*=1-.25*s.props.filter(o=>o.k==='coupler'&&o.hp>0).length;
  if (e.froz > 0 && type !== 'ice') d *= 2.5;
  if (type === 'ice' && !def.boss) { e.froz = Math.min(200, e.froz + 34); }
  if (type === 'fire' && d > 0 && !def.mech) e.burn = Math.max(e.burn, 80);
  if (d <= 0) { emit(s, 'ping', e.x, e.y - def.h / 2); return; }
  e.hp -= d; e.hurt = 5; e.al = Math.max(e.al, 12); e.lost = 0;
  if (e.k !== 'nest' && dir) e.face = e.al < 20 ? -dir : e.face;
  if (!def.boss && !def.mech && def.ai !== 'nest') { e.vx += dir * Math.min(2.4, d * 0.35); if (type === 'blast') e.vy = Math.min(e.vy, -2.6); }
  if (e.hp > 0) { emit(s, 'hit', e.x, e.y - def.h / 2, { k: e.k, d: dir }); return; }
  if (e.k === 'dummy') { e.hp = e.max; emit(s, 'gib', e.x, e.y - 8, { k: e.k, d: dir, ty: type }); return; }
  if (def.revive && type !== 'fire' && type !== 'blast' && e.a === 0) { e.a = 1; e.down = 200; e.hp = 2; e.vx = dir * 2; emit(s, 'fall', e.x, e.y); return; }
  killEnemy(s, e, type, own, dir);
}

export function killEnemy(s: State, e: Enemy, type: Dmg, own: number, dir: number): void {
  const def = ENEMIES[e.k];
  if((s.job?.flags??0)&MOD.volatile)s.blasts.push({x:e.x,y:e.y-8,r:36,d:7,own,t:10});
  e.hp = 0;
  const p = own >= 0 ? s.players[own] : undefined;
  if (p?.on) {
    p.kills++; p.score += def.score; p.streak++;
    if (has(p, 'triage') && p.kills % 8 === 0) { p.spec = Math.min(p.spec + 1, maxSpec(p)); emit(s, 'get', p.x, p.y - 20, { s: 'TRIAGE +1' }); }
  }
  emit(s, def.boss ? 'bossdie' : e.froz > 0 ? 'shatter' : 'gib', e.x, e.y - def.h / 2, { k: e.k, d: dir, ty: type });
  if (def.boss) {
    for (let i = 0; i < 14; i++) s.blasts.push({ x: e.x + (rnd(s) - 0.5) * def.w * 1.3, y: e.y - rnd(s) * def.h, r: 26, d: 4, own: 9, t: 6 + i * 7 });
    s.shots = s.shots.filter((q) => q.own >= 0);
  } else if (def.mech || e.k === 'jet') s.blasts.push({ x: e.x, y: e.y - def.h / 2, r: def.hp > 20 ? 44 : 22, d: 5, own: 9, t: 4 });
  if (e.k === 'porter') s.props.push({ id: s.nid++, k: 'gas', x: e.x, y: e.y - 6, vx: 0, vy: 0, ground: false, plat: 0, t: 70, hp: 1, n: -1, w: 9, h: 18, s: '', on: true });
  if (own >= 0 && (type === 'melee' || type === 'crush')) freeze(s, 2);
  if (def.boss) freeze(s, 5);
  if (!def.mech) scare(s, e.x, e.y - 8, 74, 70);
  if (e.k === 'bomber') s.blasts.push({ x: e.x, y: e.y - 8, r: 40, d: 9, own: 9, t: 5 });
  if (e.k === 'payloader' && rnd(s) < 0.5) s.picks.push({ id: s.nid++, k: 'shield', x: e.x, y: e.y - 12, vy: -3, t: 0 });
}

export const maxSpec = (p: Player): number => HERO[p.hero].ammo + (p.perk === 'xspec' ? 2 : 0);

/** One hit kills, unless something absorbs it. Returns true if the player died. */
export function hitPlayer(s: State, p: Player, type: Dmg, dir = 0): boolean {
  if (!p.alive || p.inv > 0 || p.out || s.phase === 'won' || s.phase === 'hub') return false;
  if (type === 'shock' && has(p, 'insulated')) return false;
  if (type === 'crush' && has(p, 'hardhat')) return false;
  if (type === 'fire' && has(p, 'fireproof')) return false;
  if (p.rush > 0 && p.hero === 'intern') return false;
  if (p.mech > 0) {
    p.mech -= type === 'crush' ? 4 : 2; p.inv = 14; emit(s, 'clang', p.x, p.y - 14);
    if (p.mech <= 0) { p.mech = 0; p.inv = 70; p.vy = -5; p.gun = ''; s.blasts.push({ x: p.x, y: p.y - 10, r: 44, d: 8, own: p.slot, t: 3 }); }
    return false;
  }
  if (p.shield) { p.shield = false; p.shieldT = 0; p.inv = 50; p.vx = dir * 2; emit(s, 'shieldpop', p.x, p.y - 8); return false; }
  if (p.armor) { p.armor = false; p.inv = 60; p.vx = dir * 2; emit(s, 'clang', p.x, p.y - 8); return false; }
  killPlayer(s, p, type, dir);
  return true;
}
export function killPlayer(s: State, p: Player, type: Dmg, dir = 0): void {
  if (!p.alive) return;
  p.lastCause=type; p.alive = false; p.deadT = 72; p.deaths++; s.deaths++; p.streak = 0; p.mech = 0; p.gun = ''; p.ammo = 0; p.jet = 0; p.over = 0; p.rush = 0; p.cloak = 0; p.shield = false; p.grap = 0; p.quake = false; p.burn = 0; p.hold = 0; p.grabT = 0; p.ram = 0;
  freeze(s, 3);
  emit(s, 'pdie', p.x, p.y - 8, { slot: p.slot, h: p.hero, d: dir, ty: type });
}

export function explode(s: State, x: number, y: number, r: number, d: number, own: number, crewTnt=false, by = own): void {
  emit(s, 'boom', x, y, { r, own });
  const friendly = (own >= 0 && own < 4) || own === FORMER_CREW;
  blastTiles(s, x, y, r, d, by);
  for (const e of s.ents) {
    const def = ENEMIES[e.k], big = enemyScale(s.job?.flags, def.boss), cx = clamp(x, e.x - def.w * big / 2, e.x + def.w * big / 2), cy = clamp(y, e.y - def.h * big, e.y), q = len(cx - x, cy - y);
    if (q < r + 4) {
      const hp=e.hp;
      hurtEnemy(s, e, Math.max(1, d * (1.1 - 0.5 * (q / r))), 'blast', own >= 0 && own < 4 ? own : -1, sign(e.x - x));
      if(crewTnt && e.wave && e.hp < hp)s.contract=true;
    } else if (q < r + 160) { e.lost = 0; if (e.al === 0 && e.k !== 'dummy') e.face = sign(x - e.x) || e.face; }
  }
  for (const p of s.players) {
    if (!p.on || !p.alive) continue;
    const q = len(p.x - x, p.y - ph(p) / 2 - y);
    if (q > r + 3) continue;
    const mine = own === p.slot;
    if (mine && has(p, 'blastproof')) { p.vy = Math.min(p.vy, -7.2); p.vx += sign(p.x - x) * 1.5; continue; }
    // Friendly blasts only shove, except at Ironhard. Wreck debris (own 9) shoves too. Barrels, gas, oil and TNT (own 8) kill.
    if ((friendly && s.rules.diff < 2) || own === 9 || has(p, 'blastproof')) { if (q > 1) { p.vx += ((p.x - x) / q) * 2.4; p.vy = Math.min(p.vy, -2.2); } continue; }
    if (q < r * 0.82) hitPlayer(s, p, 'blast', sign(p.x - x));
  }
  for (const o of s.props) if (len(o.x - x, o.y - 8 - y) < r + 8) hitProp(s, o, Math.max(1, d), own, sign(o.x - x), by);
  scare(s, x, y, r + 90, 100);
  if (r >= 40 && s.players.some((p) => p.on && p.alive && len(p.x - x, p.y - y) < 230)) freeze(s, 3);
}

export function hitProp(s: State, o: Prop, d: number, own: number, dir = 1, by = own): void {
  if (o.hp <= 0) return;
  if (SHOOTABLE.has(o.k)) {
    // A porter's lit bottle is already in the blast that killed its carrier.
    // Let its flight end on contact or fuse expiry, even through overlapping blasts.
    if (o.on && (o.k === 'gas' || o.k === 'load' || o.k === 'tank' || o.k === 'roller')) return;
    if(o.k==='coupler')o.by=by;
    o.hp -= d;
    if (o.k === 'load' || o.k === 'tank' || o.k === 'roller') {
      if (o.hp > 0) { emit(s, 'clang', o.x, o.y - 12); return; }
      o.on = true; o.hp = 1; o.n = own; o.by = by;
      if (o.k === 'load')releaseLoad(s,o,by);
      if (o.k === 'load') emit(s, 'snap', o.x, o.y - o.h - 6);
      else if (o.k === 'tank') { o.t = 44; emit(s, 'hiss', o.x, o.y); }
      else { o.vx = (dir || 1) * 1.2; o.t = 260; emit(s, 'snap', o.x, o.y - 10); }
      return;
    }
    if (o.k === 'gas' && !o.on) { o.on = true; o.t = 70; o.hp = 1; o.by = by; emit(s, 'hiss', o.x, o.y); return; }
    if (o.hp > 0) { emit(s, 'clang', o.x, o.y - 8); return; }
    o.n = own; o.by = by; // Consumed by stepProps, which spawns the effect.
  }
}

export function stepBlasts(s: State): void {
  const now = s.blasts.filter((b) => --b.t <= 0);
  s.blasts = s.blasts.filter((b) => b.t > 0);
  for (const b of now) explode(s, b.x, b.y, b.r, b.d, b.own, b.crewTnt, b.retired ? FORMER_CREW : b.by);
}

export function stepShots(s: State): void {
  const keep: State['shots'] = [];
  const domes = s.props.filter((o) => o.k === 'dome');
  for (const q of s.shots) {
    const d = SHOTS[q.k];
    if (q.own < 0 && s.slow > 0 && gameplayTick(s) % 3) { keep.push(q); continue; }
    q.life--;
    let dead = false, boom = false;
    if (!q.stuck) {
      if (d.g) q.vy = Math.min(q.vy + d.g * s.mods.grav, 8);
      if (d.drag) { q.vx *= d.drag; q.vy *= d.drag; }
      if (s.mods.wind && d.g) q.vx += s.mods.wind * 0.02;
      if (d.homing&&!q.linear) steer(s, q, d.homing, d.spd);
      const n = Math.ceil(Math.max(Math.abs(q.vx), Math.abs(q.vy)) / 6) || 1;
      for (let i = 0; i < n && !dead && !q.stuck; i++) {
        const ox = q.x, oy = q.y;
        q.x += q.vx / n; q.y += q.vy / n;
        const tx = Math.floor(q.x / TS), ty = Math.floor(q.y / TS), k = tileAt(s, tx, ty);
        if (MATS[k].solid && !(q.own < 0 && d.type === 'bullet' && k === T.GRATE)) {
          if (d.fire && MATS[k].flam) ignite(s, tx, ty, q.own);
          if (d.stick) { q.stuck = true; q.x = ox; q.y = oy; q.vx = q.vy = 0; emit(s, 'stick', q.x, q.y); break; }
          if (d.fuse && d.bounce) { bounce(s, q, ox, oy, 0.62); break; }
          if (d.blast && !d.fuse) { dead = boom = true; q.x = ox; q.y = oy; break; }
          let broke = false;
          if (d.tile) {
            broke = damageTile(s, tx, ty, d.tile * (q.mul > 1 ? 2 : 1), d.type, q.own);
            if (d.tileR) { damageTile(s, tx, ty - 1, d.tile, d.type, q.own); if (!broke) damageTile(s, tx, ty + 1, d.tile, d.type, q.own); }
          }
          if (d.ghost && (broke || MATS[k].hp < 255) && q.hits < (d.pierce ?? 0)) { q.hits++; continue; }
          if (q.bn > 0 && !(broke && d.type === 'melee')) { q.bn--; bounce(s, q, ox, oy, 1); emit(s, 'ric', q.x, q.y); break; }
          if (broke && d.type === 'melee' && q.hits < 9) { q.hits++; continue; }
          emit(s, 'spark', ox, oy, { k: q.k }); dead = true; break;
        }
        if (q.own < 0) {
          for (const o of domes) if (len(o.x - q.x, o.y - 8 - q.y) < 40) { emit(s, 'ping', q.x, q.y); dead = true; }
          for (const p of s.players) {
            if (dead || !p.on || !p.alive || p.inv > 0 && !d.blast) continue;
            if (Math.abs(p.x - q.x) < pw(p) / 2 + d.size / 2 - 1 && q.y > p.y - ph(p) - 1 && q.y < p.y + 1) {
              if (d.blast) { boom = true; dead = true; break; }
              hitPlayer(s, p, d.type, sign(q.vx)); if (!d.pierce) dead = true;
            }
          }
        }
        if (!dead && (q.own >= 0 || q.own === WILD)) {
          for (const e of s.ents) {
            if (e.hp <= 0 || e.down > 0 || e.held || e.id === q.last) continue;
            const f = ENEMIES[e.k], scale=enemyScale(s.job?.flags,f.boss);
            if (Math.abs(e.x - q.x) > f.w*scale / 2 + d.size / 2 || q.y < e.y - f.h*scale - d.size / 2 || q.y > e.y + d.size / 2) continue;
            if (f.ai === 'shield' && e.froz <= 0 && e.stun <= 0 && (d.type === 'bullet' || d.type === 'melee') && !d.ghost && sign(q.vx) === -e.face) {
              e.src += d.dmg; if (e.src >= 10) { e.src = 0; e.stun = 100; emit(s, 'guardbreak', e.x, e.y - 10); } // Sustained fire breaks the guard.
              emit(s, 'ping', q.x, q.y); q.vx *= -0.6; q.own = -2; dead = !d.bounce; break;
            }
            if (d.blast && !d.fuse) { boom = dead = true; break; }
            if (d.stick) { if (!f.boss) break; q.stuck = true; q.vx = q.vy = 0; break; }
            if (d.fuse) break;
            hurtEnemy(s, e, d.dmg * q.mul, d.type, q.own, sign(q.vx));
            if (d.type === 'shock') chain(s, e, q);
            q.last = e.id;
            if (++q.hits > (d.pierce ?? 0)) { dead = true; break; }
          }
          if (!dead) for (const o of s.props) {
            if (o.k === 'load' && !o.on && o.hp > 0 && Math.abs(o.x - q.x) < 6 && q.y <= o.y - o.h && q.y > o.y - o.h - o.t) {
              hitProp(s, o, 99, q.own);
              if (d.fuse || d.pierce) continue;
              dead = true;
              boom = !!d.blast;
              break;
            }
            if (SHOOTABLE.has(o.k) && o.hp > 0 && (!o.on || o.k === 'barrel') && Math.abs(o.x - q.x) < o.w / 2 + 2 && q.y > o.y - o.h && q.y < o.y) {
              if (d.blast && !d.fuse) boom = true; else if (!d.fuse) hitProp(s, o, Math.max(1, d.dmg * q.mul), q.own, sign(q.vx));
              if (!d.pierce && !d.fuse) { dead = true; break; }
            }
          }
        }
        if (q.y > s.H * TS + 40 || q.x < 0 || q.x > s.W * TS || q.y < -400) { dead = true; if (d.blast) boom = true; }
        if (!dead && d.fire && gameplayTick(s) % 5 === 0 && MATS[k].flam) ignite(s, tx, ty, q.own);
      }
    }
    // Nothing explosive fizzles out. A lobbed one keeps falling until it lands, anything else bursts where it is.
    if (q.life <= 0) { if (d.blast && d.g && !d.fuse) q.life = 1; else { dead = true; if (d.blast) boom = true; } }
    if (q.k === 'well' && !dead) pull(s, q.x, q.y, 70);
    if (dead && boom) {
      if (d.r) explode(s, q.x, q.y, d.r, (d.blast ?? 4) * (q.mul > 1 ? 1.5 : 1), q.own);
      if (d.fire) for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) if (solidPx(s, q.x + i * TS, q.y + (j + 1) * TS) || MATS[tileAt(s, Math.floor(q.x / TS) + i, Math.floor(q.y / TS) + j)].flam) ignite(s, Math.floor(q.x / TS) + i, Math.floor(q.y / TS) + j, q.own);
    }
    if (!dead) keep.push(q);
  }
  // Explosions may have appended to s.shots, so merge what was added during the loop.
  s.shots = keep;
}

function bounce(s: State, q: State['shots'][number], ox: number, oy: number, keep: number): void {
  const hx = solidPx(s, q.x, oy), hy = solidPx(s, ox, q.y);
  if (hx || (!hx && !hy)) q.vx *= -keep;
  if (hy || (!hx && !hy)) q.vy *= -keep;
  if (keep < 1 && hy) q.vx *= 0.8;
  q.x = ox; q.y = oy;
}
function steer(s: State, q: State['shots'][number], f: number, spd: number): void {
  let best = 260, tx = 0, ty = 0;
  if (q.own >= 0) { for (const e of s.ents) if (e.hp > 0 && e.k !== 'dummy') { const n = len(e.x - q.x, e.y - q.y); if (n < best) { best = n; tx = e.x; ty = e.y - ENEMIES[e.k].h / 2; } } }
  else for (const p of s.players) if (p.on && p.alive && p.cloak <= 0) { const n = len(p.x - q.x, p.y - q.y); if (n < best) { best = n; tx = p.x; ty = p.y - 8; } }
  if (best >= 260) return;
  const n = Math.max(1, len(tx - q.x, ty - q.y));
  q.vx += ((tx - q.x) / n) * f; q.vy += ((ty - q.y) / n) * f;
  const v = Math.max(0.1, len(q.vx, q.vy)); q.vx *= spd / v; q.vy *= spd / v;
}
function chain(s: State, from: Enemy, q: State['shots'][number]): void {
  let left = 2, x = from.x, y = from.y - 8;
  for (const e of s.ents) {
    if (e === from || e.hp <= 0 || e.down > 0 || left <= 0) continue;
    if (len(e.x - x, e.y - 8 - y) < 60) { emit(s, 'arc', x, y, { x2: e.x, y2: e.y - 8 }); hurtEnemy(s, e, 1, 'shock', q.own, sign(e.x - x)); x = e.x; y = e.y - 8; left--; }
  }
}
export function pull(s: State, x: number, y: number, r: number): void {
  for (const e of s.ents) {
    const f = ENEMIES[e.k]; if (f.boss || f.ai === 'nest' || f.ai === 'turret' || e.hp <= 0) continue;
    const q = len(e.x - x, e.y - 8 - y); if (q < r && q > 4) { e.vx += ((x - e.x) / q) * 0.5; e.vy += ((y - e.y + 8) / q) * 0.6; }
  }
}
export function radial(s: State, k: string, x: number, y: number, n: number, off: number): void {
  const v = SHOTS[k].spd;
  for (let i = 0; i < n; i++) { const a = off + (i * 1024) / n; shoot(s, k, x, y, icos(a) * v, isin(a) * v, -1); }
}
