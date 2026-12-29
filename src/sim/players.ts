// Hero movement, weapons, specials, melee, respawn.
import { TS, approach, clamp, icos, isin, len, rnd, rint, sign } from './math.ts';
import { MATS, T } from './tiles.ts';
import { B, emit, type Player, type State } from './state.ts';
import { HIT, damageTile, ignite, moveBody, solidPx, tileAt } from './world.ts';
import { MH, MW, PH, PW, explode, has, hitPlayer, hurtEnemy, killPlayer, maxSpec, ph, pw, shoot } from './combat.ts';
import { HERO } from '../content/heroes.ts';
import { ENEMIES } from '../content/enemies.ts';
import { SHOTS, WEAPONS } from '../content/weapons.ts';
import { heroesFor } from '../content/campaign.ts';

export const RULES = {
  grav: 0.29, fall: 6.6, runA: 0.34, runF: 0.4, airA: 0.25, airF: 0.08, iceA: 0.09, iceF: 0.025, cut: 0.45, coyote: 6, buffer: 7,
  slide: 0.9, climb: 1.55, ladder: 1.7, respawnInv: 90, melee: 16, burn: 16,
};

export function newPlayer(slot: number): Player {
  return {
    slot, homePerk:'none', joined: 0, on: false, bot: false, hero: 'mags', start: 'mags', perk: 'none', hat: 0, x: 0, y: 0, vx: 0, vy: 0, ground: false, plat: 0, face: 1, alive: false, out: false,
    lives: 0, deadT: 0, inv: 0, prev: 0, coyote: 0, buf: 0, wall: 0, climb: false, air: 0, dashT: 0, cool: 0, spin: 0, spec: 0, melT: 0, melD: 0,
    shield: false, shieldT: 0, armor: false, gun: '', ammo: 0, jet: 0, mech: 0, over: 0, cloak: 0, rush: 0, gx: 0, gy: 0, grap: 0, burn: 0, work: 0, quake: false,
    kills: 0, streak: 0, rescues: 0, deaths: 0, score: 0, taunt: 0, shotT: 0,
  };
}

export function setHero(p: Player, hero: string): void { p.hero = hero; p.spec = maxSpec(p); p.armor = has(p, 'armor'); p.spin = 0; p.grap = 0; p.quake = false; p.rush = 0; p.cloak = 0; }

export function pickHero(s: State, p: Player): string {
  if (s.job?.hero) return s.job.hero;
  if (s.rules.lock) return p.start;
  const used = s.players.filter((q) => q.on && q !== p).map((q) => q.hero);
  const all = heroesFor(s.cleared).filter((h) => h !== p.hero), pool = all.filter((h) => !used.includes(h));
  const from = pool.length ? pool : all;
  return from.length ? from[rint(s, 0, from.length - 1)] : p.hero;
}

export function spawnPlayer(s: State, p: Player, x: number, y: number): void {
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.alive = true; p.out = false; p.deadT = 0; p.inv = RULES.respawnInv; p.plat = 0; p.burn = 0; p.work = 0; p.melT = 0; p.cool = 0; p.climb = false; p.wall = 0;
  p.armor = has(p, 'armor'); p.gun = ''; p.ammo = 0; p.mech = 0; p.spec = maxSpec(p);
  if (p.perk === 'padded') { p.shield = true; p.shieldT = 480; }
  emit(s, 'spawn', x, y - 8, { slot: p.slot, h: p.hero });
}

function respawn(s: State, p: Player): void {
  const mate = s.players.find((q) => q.on && q.alive && !q.out && q.ground);
  let x = s.cpx, y = s.cpy;
  if (mate) { x = mate.x; y = mate.y; }
  const lift = s.plats.find((q) => q.k === 'rise');
  if (lift && !mate) { x = lift.x; y = lift.y; } // Rejoin the lift where it is.
  setHero(p, pickHero(s, p));
  spawnPlayer(s, p, x, y);
}

export function stepPlayer(s: State, p: Player, inp: number): void {
  const press = inp & ~p.prev;
  p.prev = inp;
  if (p.out) return;
  if (!p.alive) {
    if (p.deadT > 0) p.deadT--;
    else if (s.phase === 'hub') { p.lives = 9; spawnPlayer(s, p, s.sx, s.sy); }
    else if (p.lives > 0 && s.phase === 'play') { p.lives--; respawn(s, p); }
    return;
  }
  for (const k of ['inv', 'cool', 'cloak', 'over', 'dashT', 'taunt', 'shotT', 'rush'] as const) if (p[k] > 0) p[k]--;
  if (p.shieldT > 0 && --p.shieldT === 0) p.shield = false;
  const h = HERO[p.hero];
  const dir = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0);
  if (press & B.TAUNT) { p.taunt = 70; emit(s, 'taunt', p.x, p.y - 24, { slot: p.slot, h: p.hero }); }

  // Horizontal movement.
  const under = p.ground ? MATS[tileAt(s, Math.floor(p.x / TS), Math.floor((p.y + 2) / TS))] : MATS[0];
  const icy = p.ground && (under.ice || s.mods.ice) && p.perk !== 'boots';
  let max = h.speed * (p.rush > 0 ? 1.45 : 1) * (p.mech > 0 ? 0.75 : 1);
  if (p.dashT <= 0 && !p.grap) {
    const acc = p.ground ? (icy ? RULES.iceA : RULES.runA) : RULES.airA, fr = p.ground ? (icy ? RULES.iceF : RULES.runF) : RULES.airF;
    if (icy) max *= 1.2;
    if (dir) { if (Math.abs(p.vx) <= max || sign(p.vx) !== dir) p.vx = approach(p.vx, dir * max, acc); else p.vx = approach(p.vx, dir * max, fr); }
    else p.vx = approach(p.vx, 0, fr);
    if (dir && p.melT < RULES.melee - 6) p.face = dir;
  }
  if (s.mods.wind && !p.ground) p.vx += s.mods.wind * 0.012;

  // Ladders.
  const inLad = MATS[tileAt(s, Math.floor(p.x / TS), Math.floor((p.y - 5) / TS))].climb, onLad = MATS[tileAt(s, Math.floor(p.x / TS), Math.floor((p.y + 2) / TS))].climb;
  if (p.mech <= 0 && ((inLad && inp & B.U) || ((inLad || onLad) && inp & B.D && !(p.ground && !onLad)))) p.climb = true;
  if (!inLad && !(onLad && inp & B.D)) p.climb = false;
  if (p.climb) {
    p.vy = ((inp & B.D ? 1 : 0) - (inp & B.U ? 1 : 0)) * RULES.ladder; p.air = 0; p.coyote = RULES.coyote;
    if (!dir) p.x = approach(p.x, Math.floor(p.x / TS) * TS + 8, 1);
    if (press & B.JUMP) { p.climb = false; p.vy = -h.jump * 0.85; p.buf = 0; p.coyote = 0; }
  }

  // Walls.
  const w = pw(p), hh = ph(p);
  p.wall = 0;
  if (!p.ground && !p.climb && dir && p.mech <= 0) {
    const ex = p.x + dir * (w / 2 + 1.5);
    if (ex > 0 && ex < s.W * TS && (solidPx(s, ex, p.y - 2) || solidPx(s, ex, p.y - hh / 2) || solidPx(s, ex, p.y - hh + 1))) p.wall = dir; // The map edge cannot be climbed.
    // Ledge snap: slide into a one-tile opening instead of scraping past it.
    if (p.wall && !p.quake) {
      const ty = Math.floor((p.y - 7) / TS), col = Math.floor(ex / TS), at = (ty + 1) * TS;
      if (!solidPx(s, ex, ty * TS + 8) && solidPx(s, ex, at + 4) && p.y - at < 1.5 && at - p.y < 5 && p.vy > -1 && !solidPx(s, p.x, at - 14) && col >= 0) { p.y += clamp(at - p.y, -2.2, 2.2); if (Math.abs(p.y - at) < 0.6) p.y = at; p.vy = 0; p.wall = 0; p.vx = dir * 0.8; }
    }
  }
  // Jumping.
  if (p.ground) { p.coyote = RULES.coyote; p.air = 0; } else if (p.coyote > 0) p.coyote--;
  if (press & B.JUMP && !p.climb) p.buf = RULES.buffer; else if (p.buf > 0) p.buf--;
  if (p.buf > 0 && !p.climb) {
    const jv = h.jump * (p.mech > 0 ? 1.12 : 1);
    if (p.coyote > 0) {
      if (inp & B.D && p.ground && tileAt(s, Math.floor(p.x / TS), Math.floor((p.y + 2) / TS)) === T.PLANK) p.y += 2;
      else { p.vy = -jv; emit(s, 'jump', p.x, p.y); }
      p.buf = 0; p.coyote = 0; p.ground = false; p.plat = 0;
    } else if (p.wall) { p.vy = -jv * 0.9; p.buf = 0; p.air = 0; emit(s, 'wjump', p.x, p.y); }
    else {
      const back = solidPx(s, p.x - w / 2 - 4, p.y - 6) ? 1 : solidPx(s, p.x + w / 2 + 4, p.y - 6) ? -1 : 0;
      if (back && p.mech <= 0) { p.vy = -jv * 0.9; p.vx = back * max * 1.15; p.face = back; p.buf = 0; p.air = 0; emit(s, 'wjump', p.x, p.y); }
      else if (p.air === 0 && has(p, 'doublejump')) { p.vy = -jv * 0.95; p.air = 1; p.buf = 0; emit(s, 'djump', p.x, p.y); }
      else if (p.air === 0 && has(p, 'airdash')) { p.air = 1; p.buf = 0; p.dashT = 11; p.face = dir || p.face; p.vx = p.face * 6.2; p.vy = 0; p.inv = Math.max(p.inv, 8); emit(s, 'dash', p.x, p.y - 6, { d: p.face }); }
    }
  }
  if (p.vy < -2 && !(inp & B.JUMP) && !p.grap && p.dashT <= 0) p.vy *= 1 - RULES.cut * 0.45;

  // Vertical forces.
  if (p.grap > 0) stepGrapple(s, p, press);
  else if (p.dashT > 0) p.vy = 0;
  else if (!p.climb) {
    p.vy = Math.min(p.vy + RULES.grav * s.mods.grav, p.quake ? 9 : RULES.fall);
    if (p.wall && !p.quake) {
      if (inp & (B.U | B.JUMP) && p.vy > -RULES.climb) { p.vy = -RULES.climb; p.air = 0; if (s.tick % 9 === 0) emit(s, 'climb', p.x + p.wall * 6, p.y - 6); }
      else if (p.vy > RULES.slide) p.vy = RULES.slide;
    }
    if (inp & B.JUMP && p.vy > 0) {
      if (p.jet > 0) { p.vy = approach(p.vy, -2.6, 0.75); }
      else if (has(p, 'glide') && !p.quake) p.vy = Math.min(p.vy, 1.05);
    }
    if (p.jet > 0 && inp & B.JUMP && !p.ground && p.vy > -2.6) { p.vy = approach(p.vy, -2.6, 0.55); p.jet--; if (s.tick % 3 === 0) emit(s, 'jet', p.x - p.face * 4, p.y - 4); }
  }
  if (p.mech > 0) {
    smash(s,p);
    if(s.job?.mode==='dig' && (inp & B.MELEE)) {
      const down=!!(inp & B.D), tx=Math.floor(p.x/TS), ty=Math.floor((p.y-1)/TS);
      for(let i=-1;i<=1;i++) for(let n=1;n<=2;n++) damageTile(s,tx+(down?i:n*p.face),ty+(down?n:i-1),9,'crush',p.slot);
    }
  }
  // Buried by debris: break the tile around the hero, or rise out of bedrock.
  else if (solidPx(s, p.x, p.y - 7)) { const ex = Math.floor(p.x / TS), ey = Math.floor((p.y - 7) / TS); damageTile(s, ex, ey, 99, 'crush', p.slot); if (solidPx(s, p.x, p.y - 7)) { p.y -= 2; p.vy = 0; } }
  const wasAir = !p.ground, fv = p.vy;
  const drop = !!(inp & B.D) && !p.mech;
  if (under.conv && p.ground) { const v = p.vx; p.vx = under.conv * 1.1; moveBody(s, p, w, hh, drop); p.vx = v; p.ground = true; }
  const hit = moveBody(s, p, w, hh, drop && (p.climb || !!(inp & B.JUMP) || onLad));
  p.x = clamp(p.x, w / 2, s.W * TS - w / 2);
  if (hit & HIT.DOWN && wasAir) { if (fv > 3) emit(s, 'thud', p.x, p.y, { v: fv }); if (p.quake) quakeLand(s, p); }
  if (p.climb && p.ground && inp & B.D) p.climb = false;

  // Tile contact.
  const tx = Math.floor(p.x / TS);
  if (p.ground && MATS[tileAt(s, tx, Math.floor((p.y + 2) / TS))].bounce) { p.vy = -8.4; p.ground = false; p.air = 0; p.coyote = 0; emit(s, 'boing', p.x, p.y); }
  const k = tileAt(s, tx, Math.floor((p.y - 3) / TS));
  if (MATS[k].deadly) {
    if (k === T.SPIKE) { if (p.perk !== 'boots' && p.mech <= 0) hitPlayer(s, p, 'crush'); }
    else if (k === T.LAVA && has(p, 'fireproof')) { p.vy = -6; }
    else if (hitPlayer(s, p, k === T.LAVA ? 'fire' : 'acid')) return;
    else p.vy = Math.min(p.vy, -5.5);
    if (!p.alive) return;
  }
  if (p.y > s.H * TS + 24) { p.inv = 0; killPlayer(s, p, 'crush'); return; }
  let hot = false;
  for (const f of s.fires) if (Math.abs(f.x * TS + 8 - p.x) < 11 && p.y > f.y * TS - 5 && p.y - PH < f.y * TS + 16) { hot = true; break; }
  p.burn = hot && !has(p, 'fireproof') && p.inv <= 0 ? p.burn + 1 : Math.max(0, p.burn - 2);
  if (p.burn > RULES.burn) { p.burn = 0; if (hitPlayer(s, p, 'fire')) return; }

  // Attacks.
  if (press & B.MELEE && p.melT <= 0 && p.mech <= 0) { p.melT = RULES.melee; p.melD = inp & B.D ? 2 : inp & B.U ? 1 : 0; emit(s, 'swing', p.x + p.face * 8, p.y - 8, { d: p.face, v: p.melD, slot: p.slot }); }
  if (p.melT > 0) { p.melT--; if (p.melT === RULES.melee - 4) melee(s, p); }
  const W = WEAPONS[p.gun || h.weapon];
  if (inp & B.FIRE) {
    if (W.spin && p.spin < W.spin) p.spin++;
    if (p.cool <= 0 && (!W.spin || p.spin >= W.spin * 0.6)) fire(s, p, W);
  } else if (p.spin > 0) p.spin -= 2;
  if (press & B.SPEC && p.mech <= 0) special(s, p, inp);
  else if (press & B.SPEC && p.mech > 0) { p.mech = 0; p.gun = ''; p.vy = -5; p.inv = 60; s.blasts.push({ x: p.x, y: p.y - 10, r: 56, d: 14, own: p.slot, t: 14 }); }
}

function fire(s: State, p: Player, W: (typeof WEAPONS)[string]): void {
  const d = SHOTS[W.shot], boost = p.over > 0 || p.rush > 0;
  const y = p.y - (p.mech > 0 ? 17 : 7), x = p.x + p.face * (p.mech > 0 ? 12 : 7);
  for (let i = 0; i < (W.count ?? 1); i++) {
    const sp = (rnd(s) - 0.5) * (W.spread ?? 0) * 2;
    shoot(s, W.shot, x, y, p.face * d.spd * (W.count && W.count > 2 ? 0.8 + rnd(s) * 0.35 : 1), sp + (W.lift ?? 0), p.slot, p.over > 0 ? 2 : 1);
  }
  p.cool = Math.max(1, Math.floor(W.rate * (boost ? 0.55 : 1)));
  p.shotT = 6;
  if (W.recoil) p.vx -= p.face * W.recoil * (p.ground ? 0.6 : 1);
  if (WEAPONS[p.gun || HERO[p.hero].weapon].spin && !p.ground && p.vy > 0.6) p.vy -= 0.2;
  emit(s, 'shot', x + p.face * 4, y, { k: W.sfx, d: p.face, slot: p.slot });
  if (p.gun && p.gun !== 'mech' && --p.ammo <= 0) { p.gun = ''; emit(s, 'empty', p.x, p.y - 20); }
}

function melee(s: State, p: Player): void {
  const dig = has(p, 'digger');
  const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 7) / TS), f = p.face;
  const cells: [number, number][] = p.melD === 0 ? [[tx + f, ty]] : p.melD === 1 ? [[tx, ty - 1]] : [[tx, ty + 1]];
  if (p.melD === 0) { if (Math.abs(p.x + f * 5 - (tx + (f > 0 ? 1 : 0)) * TS) > 9) cells.unshift([tx, ty]); if (dig) cells.push([tx + f, ty - 1], [tx + f, ty + 1], [tx + 2 * f, ty]); }
  else if (dig) cells.push([tx - 1, cells[0][1]], [tx + 1, cells[0][1]], [tx, cells[0][1] + (p.melD === 1 ? -1 : 1)]);
  else if (p.melD === 2) { const e = Math.floor((p.x + (p.x - tx * TS > 8 ? 5 : -5)) / TS); if (e !== tx) cells.push([e, ty + 1]); }
  for (const [x, y] of cells) damageTile(s, x, y, dig ? 6 : 3, 'melee', p.slot);
  const hx = p.melD ? 14 : 24, hy = p.melD ? 26 : 16, cx = p.melD ? p.x : p.x + f * 13, cy = p.melD === 1 ? p.y - 22 : p.melD === 2 ? p.y + 4 : p.y - 8;
  for (const e of s.ents) {
    const d = ENEMIES[e.k];
    if (Math.abs(e.x - cx) < hx / 2 + d.w / 2 && Math.abs(e.y - d.h / 2 - cy) < hy / 2 + d.h / 2) hurtEnemy(s, e, dig ? 7 : 5, 'melee', p.slot, f);
  }
  for (const q of s.shots) if (q.own < 0 && Math.abs(q.x - cx) < 18 && Math.abs(q.y - cy) < 14) { q.own = p.slot; q.vx = f * Math.max(4, Math.abs(q.vx) * 1.5); q.vy *= 0.3; q.mul = 2; q.life = Math.max(q.life, 40); emit(s, 'parry', q.x, q.y); }
  for (const o of s.props) if (o.hp > 0 && (o.k === 'target' || o.k === 'crate' || o.k === 'barrel') && Math.abs(o.x - cx) < 18 && Math.abs(o.y - 8 - cy) < 20) { if (o.k === 'barrel') { o.vx = f * 4.5; o.vy = -2.4; o.on = true; } else o.hp -= 5; if (o.hp <= 0) o.n = p.slot; }
}

function special(s: State, p: Player, inp: number): void {
  const h = HERO[p.hero];
  if (p.spec <= 0) { emit(s, 'nope', p.x, p.y - 20); return; }
  const x = p.x + p.face * 6, y = p.y - 9, up = !!(inp & B.U), f = p.face, own = p.slot;
  const toss = (k: string, vx: number, vy: number) => shoot(s, k, x, y, f * vx + p.vx * 0.4, up ? vy - 2.2 : vy, own);
  switch (h.spec) {
    case 'brace': {
      const ty=Math.floor((p.y-1)/TS);
      for(let i=1;i<=6;i++) {
        const tx=Math.floor(p.x/TS)+i*f, at=ty*s.W+tx;
        if(tx>=0&&tx<s.W&&ty>=0&&ty<s.H&&!s.t[at]) { s.t[at]=T.PLANK; s.hp[at]=MATS[T.PLANK].hp; }
      }
      break;
    }
    case 'bore':
      for(let i=-1;i<=1;i++) for(let j=0;j<6;j++) damageTile(s,Math.floor(p.x/TS)+i,Math.floor(p.y/TS)+j,12,'crush',own);
      break;
    case 'dynamite': toss('dynamite', 3.6, -2.8); break;
    case 'rockets': for (let i = 0; i < 6; i++) shoot(s, 'rocketlet', p.x - f * 4, p.y - 12, f * (2.2 + i * 0.35), -3.4 + i * 0.75, own); p.vx -= f * 2; break;
    case 'emp':
      emit(s, 'emp', p.x, p.y - 8, { r: 130 });
      for (const e of s.ents) if (len(e.x - p.x, e.y - p.y) < 130) { const d = ENEMIES[e.k]; if (d.mech) e.stun = d.boss ? 90 : 240; hurtEnemy(s, e, 5, 'shock', own, sign(e.x - p.x)); }
      s.shots = s.shots.filter((q) => q.own >= 0 || len(q.x - p.x, q.y - p.y) > 130);
      break;
    case 'molotov': toss('molotov', 4.2, -2.6); break;
    case 'sticky': toss('sticky', 4.6, -2); break;
    case 'grapple': if (!grapple(s, p, inp)) return; break;
    case 'cloak': p.cloak = 240; emit(s, 'cloak', p.x, p.y - 8); break;
    case 'bubble': {
      s.props.push({ id: s.nid++, k: 'dome', x: p.x, y: p.y, vx: 0, vy: 0, ground: false, plat: 0, t: 420, hp: 1, n: own, w: 80, h: 80, s: '', on: true });
      const m = s.players.find((q) => q.on && !q.alive && q.lives <= 0);
      if (m) { s.revives++; m.lives = 1; m.deadT = 0; }
      emit(s, 'dome', p.x, p.y - 8); break;
    }
    case 'quake': p.quake = true; p.vy = p.ground ? -5.2 : 5; p.ground = false; p.inv = Math.max(p.inv, 40); break;
    case 'airstrike': for (let i = 0; i < 7; i++) { const bx = p.x + f * (50 + i * 24); shoot(s, 'airbomb', bx, Math.max(-30, p.y - 230 - i * 22), f * 0.8, 3, own); } emit(s, 'whistle', p.x, p.y); break;
    case 'timewarp': s.slow = Math.max(s.slow, 240); emit(s, 'warp', p.x, p.y - 8); break;
    case 'espresso': p.rush = 240; emit(s, 'rush', p.x, p.y - 8); break;
  }
  p.spec--;
}

function quakeLand(s: State, p: Player): void {
  p.quake = false; p.inv = Math.max(p.inv, 20);
  const tx = Math.floor(p.x / TS), ty = Math.floor((p.y + 2) / TS);
  for (let d = 0; d < 3; d++) for (let i = -2 + (d >> 1); i <= 2 - (d >> 1); i++) damageTile(s, tx + i, ty + d, 9, 'crush', p.slot);
  for (const e of s.ents) if (Math.abs(e.x - p.x) < 96 && Math.abs(e.y - p.y) < 40) hurtEnemy(s, e, 9, 'crush', p.slot, sign(e.x - p.x));
  emit(s, 'quake', p.x, p.y);
}

function grapple(s: State, p: Player, inp: number): boolean {
  const lr = !!(inp & (B.L | B.R)), up = !!(inp & B.U);
  const a = up ? (lr ? 896 : 768) : 960; // Straight up, 45 degrees, or a shallow forward angle.
  const cx = icos(a) * (up && !lr ? 0 : p.face), cy = isin(a);
  for (let d = 8; d < 230; d += 4) {
    const x = p.x + cx * d, y = p.y - 9 + cy * d;
    for (const e of s.ents) { const f = ENEMIES[e.k]; if (e.hp > 0 && Math.abs(e.x - x) < f.w / 2 + 3 && y > e.y - f.h - 3 && y < e.y) hurtEnemy(s, e, 4, 'bullet', p.slot, p.face); }
    if (y < -40) break;
    if (solidPx(s, x, y) || tileAt(s, Math.floor(x / TS), Math.floor(y / TS)) === T.PLANK) { p.gx = x - cx * 6; p.gy = y - cy * 6 + 9; p.grap = 60; p.climb = false; emit(s, 'grap', p.x, p.y - 9, { x2: x, y2: y, slot: p.slot }); return true; }
  }
  emit(s, 'nope', p.x, p.y - 20);
  return false;
}
function stepGrapple(s: State, p: Player, press: number): void {
  const dx = p.gx - p.x, dy = p.gy - p.y, q = len(dx, dy);
  p.grap--;
  if (q < 9 || press & B.JUMP || p.grap <= 0) { p.grap = 0; p.vx = clamp(p.vx * 0.6, -4, 4); p.vy = press & B.JUMP ? -5 : clamp(p.vy * 0.5, -3.5, 0); p.air = 0; return; }
  p.vx = (dx / q) * Math.min(7, q); p.vy = (dy / q) * Math.min(7, q);
}

function smash(s: State, p: Player): void {
  if (s.tick % 5) return;
  const d = p.vx > 0.3 ? 1 : p.vx < -0.3 ? -1 : 0, x0 = Math.floor((p.x - MW / 2) / TS), x1 = Math.floor((p.x + MW / 2 - 1) / TS);
  const y0 = Math.floor((p.y - MH - (p.vy < 0 ? 4 : 0)) / TS), y1 = Math.floor((p.y - 2) / TS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) damageTile(s, x, y, 4, 'crush', p.slot);
    if (d) damageTile(s, Math.floor((p.x + d * (MW / 2 + 5)) / TS), y, 4, 'crush', p.slot);
  }
}
export function enterMech(s: State, p: Player): void { p.mech = has(p,'rigging') ? 36 : 24; p.gun = 'mech'; p.climb = false; p.inv = 40; emit(s, 'mech', p.x, p.y); void PW; }
export { ignite, explode };
