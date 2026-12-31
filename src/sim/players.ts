import {specialist,materialShot} from '../sim/specialists.ts';
import { work,reserve,magnet,concrete } from './tools.ts';
import { enemyScale } from '../content/break.ts';
import { gameplayTick } from './state.ts';
// Hero movement, weapons, specials, melee, respawn.
import { TS, approach, clamp, icos, isin, len, rnd, rint, sign } from './math.ts';
import { MATS, T } from './tiles.ts';
import { B, emit, freeze, type Enemy, type Player, type State } from './state.ts';
import { HIT, damageTile, ignite, moveBody, scare, solidPx, tileAt } from './world.ts';
import { MH, MW, PH, PW, explode, has, hitPlayer, hitProp, hurtEnemy, killPlayer, maxSpec, ph, pw, shoot } from './combat.ts';
import { HERO,HEROES, MELEE } from '../content/heroes.ts';
import { ENEMIES } from '../content/enemies.ts';
import { SHOTS, WEAPONS } from '../content/weapons.ts';
import { heroesFor } from '../content/campaign.ts';

export const RULES = {
  grav: 0.29, fall: 6.6, runA: 0.34, runF: 0.4, airA: 0.25, airF: 0.08, iceA: 0.09, iceF: 0.025, cut: 0.45, coyote: 6, buffer: 7,
  slide: 0.9, flip: 22, climb: 1.55, ladder: 1.7, respawnInv: 90, melee: 16, burn: 16, lift: 6, carry: 120,
};

export function newPlayer(slot: number): Player {
  return {
    slot, resultVote:0,callAim:0,tap:0,order:0,falls:0,assists:0,markId:0,rideId:0, rideX:0, lastCause:'', homePerk:'none', joined: 0, on: false, bot: false, hero: 'mags', start: 'mags', perk: 'none', hat: 0, x: 0, y: 0, vx: 0, vy: 0, ground: false, plat: 0, face: 1, alive: false, out: false,
    lives: 0, deadT: 0, inv: 0, prev: 0, coyote: 0, buf: 0, wall: 0, climb: false, air: 0, dashT: 0, cool: 0, spin: 0, spec: 0, melT: 0, melD: 0,
    shield: false, shieldT: 0, armor: false, gun: '', ammo: 0, jet: 0, mech: 0, over: 0, cloak: 0, rush: 0, gx: 0, gy: 0, grap: 0, burn: 0, work: 0, quake: false,
    kills: 0, streak: 0, rescues: 0, deaths: 0, score: 0, taunt: 0, shotT: 0, hold: 0, holdT: 0, grabT: 0, ram: 0, flip: 0, pending: 0, baton:false,points:0,tool:0,toolT:0,anchor:-1,chargeX:-1,chargeY:0,pingT:0,pingX:0,pingY:0,call:"",
  };
}

const footing = (s: State, x: number, y: number): boolean => solidPx(s, x, y) || tileAt(s, Math.floor(x / TS), Math.floor(y / TS)) === T.PLANK;
export function setHero(p: Player, hero: string): void { p.secondRush=0;p.tag=0;p.hero = hero; p.spec = maxSpec(p); p.armor = has(p, 'armor'); p.spin = 0; p.grap = 0; p.quake = false; p.rush = 0; p.cloak = 0; p.flip = 0; }

export function pickHero(s: State, p: Player): string {
  if (s.job?.hero) return s.job.hero;
  if (s.rules.lock) return p.start;
  const used = s.players.filter((q) => q.on && q !== p).map((q) => q.hero);
  const all = heroesFor(s.cleared).filter((h) => h !== p.hero), pool = all.filter((h) => !used.includes(h));
  const from = pool.length ? pool : all;
  return from.length ? from[rint(s, 0, from.length - 1)] : p.hero;
}

export function spawnPlayer(s: State, p: Player, x: number, y: number): void {
  p.tap=0;p.order=0;p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.lastCause=''; p.alive = true; p.out = false; p.deadT = 0; p.inv = RULES.respawnInv; p.plat = 0; p.burn = 0; p.work = 0; p.melT = 0; p.cool = 0; p.climb = false; p.wall = 0; p.hold = 0; p.grabT = 0; p.ram = 0;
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
  // No teammate can draw the crossfire away from a solo return.
  if(s.job?.mode==='plus'&&s.goal==='boss'&&!s.players.some(q=>q!==p&&q.on))p.inv+=s.wipes>=2?120:60;
}

const ACTIONS = B.JUMP | B.FIRE | B.SPEC | B.MELEE | B.TAUNT | B.RESERVE | B.ORDER;
const AIM = B.U | B.D | B.L | B.R;

/** Track releases too, so a second press during a freeze can trigger a flip. */
export function bufferActions(p: Player, inp: number): void {
  const press = inp & ~p.prev & ACTIONS;
  if (press & (B.SPEC | B.MELEE | B.ORDER | B.TAUNT)) p.pending = (p.pending & ~AIM) | (inp & AIM);
  // Preserve the tool chord (including rank) if its modifier was already held.
  if((press&~B.TAUNT)&&(inp&B.TAUNT))p.pending= (p.pending & ACTIONS) | (inp & (AIM|B.TAUNT|0x1c00));
  if(press & (B.RESERVE|B.SPEC))p.pending=(p.pending&~0x9c00)|(inp&0x9c00);
  p.pending |= press;
  p.prev = inp;
}

export function stepPlayer(s: State, p: Player, inp: number): void {
  if(p.secondRush&&--p.secondRush===0&&p.alive){p.rush=65;p.inv=Math.max(20,p.inv)}
  let pending = p.pending;
  // The remote hero can change between sampling the input and simulating it.
  // Resolve both buffered and current actions against the same confirmed kit.
  if(p.kits||s.job?.mode==='weekly'){
    const code=s.job?.mode==='weekly'?'1':p.kits?.[HEROES.findIndex(h=>h.id===p.hero)]??'1';
    const rank=code>='a'?((code.charCodeAt(0)-94)<<10)|B.VARIANT:Number(code)<<10;
    const resolve=(bits:number)=>(bits&~0x9c00)|((bits&(B.TAUNT|B.SPEC|B.RESERVE))?rank:0);
    inp=resolve(inp);pending=resolve(pending)
  }
  let press = (inp & ~p.prev) | (pending & ACTIONS);
  p.pending = 0;
  p.prev = inp;
  inp |= pending & ACTIONS;
  if (p.out) return;
  if (!p.alive) {
    if (p.deadT > 0) p.deadT--;
    else if (s.phase === 'hub') { p.lives = 9; spawnPlayer(s, p, s.sx, s.sy); }
    else if (p.lives > 0 && s.phase === 'play') { p.lives--; respawn(s, p); }
    return;
  }
  for (const k of ['inv', 'cool', 'cloak', 'over', 'dashT', 'taunt', 'shotT', 'rush', 'flip'] as const) if (p[k] > 0) p[k]--;
  if (p.shieldT > 0 && --p.shieldT === 0) p.shield = false;
  const h = HERO[p.hero];
  const dir = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0);
  if (press & B.TAUNT) { p.taunt = 70; emit(s, 'taunt', p.x, p.y - 24, { slot: p.slot, h: p.hero }); }

  const chord=(pending&(B.TAUNT|B.RESERVE|B.ORDER))?(inp&~(AIM|0x9c00))|pending:inp;
  if(pending&B.SPEC)inp=(inp&~0x9c00)|(pending&0x9c00);
  const consumed=work(s,p,chord,press,()=>special(s,p,inp,reserve(p.hero)));
  press&=~consumed;inp&=~consumed;
  // Horizontal movement.
  const under = p.ground ? MATS[tileAt(s, Math.floor(p.x / TS), Math.floor((p.y + 2) / TS))] : MATS[0];
  const icy = p.ground && (under.ice || s.mods.ice) && p.perk !== 'boots';
  let max = h.speed * (p.rush > 0 ? 1.45 : 1) * (p.mech > 0 ? 0.75 : 1);
  if (p.ram > 0) ram(s, p);
  else if (p.dashT <= 0 && !p.grap) {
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
      // Close to the ground the press waits for the landing, so a hurried hop does not waste the flip.
      else if (p.mech > 0 || inp & B.D || (p.vy > 1 && (footing(s, p.x, p.y + p.vy * 3) || footing(s, p.x, p.y + p.vy * 6)))) { /* buffered */ }
      else if (p.air < (has(p, 'doublejump') ? 2 : 1)) { p.vy = -jv * 0.92; p.air++; p.buf = 0; p.flip = RULES.flip; emit(s, 'djump', p.x, p.y, { slot: p.slot }); }
      else if (p.air === 1 && has(p, 'airdash')) { p.air = 2; p.buf = 0; p.dashT = 11; p.face = dir || p.face; p.vx = p.face * 6.2; p.vy = 0; p.inv = Math.max(p.inv, 8); emit(s, 'dash', p.x, p.y - 6, { d: p.face }); }
    }
  }
  if (p.vy < -2 && !(inp & B.JUMP) && !p.grap && p.dashT <= 0) p.vy *= 1 - RULES.cut * 0.45;

  // Vertical forces.
  if (p.grap > 0) stepGrapple(s, p, press);
  else if (p.dashT > 0) p.vy = 0;
  else if (!p.climb) {
    p.vy = Math.min(p.vy + RULES.grav * s.mods.grav, p.quake ? 9 : RULES.fall);
    if (p.wall && !p.quake) {
      if (inp & (B.U | B.JUMP) && p.vy > -RULES.climb) { p.vy = -RULES.climb; p.air = 0; if (gameplayTick(s) % 9 === 0) emit(s, 'climb', p.x + p.wall * 6, p.y - 6); }
      else if (p.vy > RULES.slide) p.vy = RULES.slide;
    }
    if (inp & B.JUMP && p.vy > 0) {
      if (p.jet > 0) { p.vy = approach(p.vy, -2.6, 0.75); }
      else if (has(p, 'glide') && !p.quake) p.vy = Math.min(p.vy, 1.05);
    }
    if (p.jet > 0 && inp & B.JUMP && !p.ground && p.vy > -2.6) { p.vy = approach(p.vy, -2.6, 0.55); p.jet--; if (gameplayTick(s) % 3 === 0) emit(s, 'jet', p.x - p.face * 4, p.y - 4); }
  }
  if (p.mech > 0) {
    smash(s,p);
    if((s.job?.mode==='dig'||s.mission===38) && (inp & B.MELEE)) {
      const down=!!(inp & B.D), tx=Math.floor(p.x/TS), ty=Math.floor((p.y-1)/TS);
      for(let i=-1;i<=1;i++) for(let n=1;n<=2;n++) damageTile(s,tx+(down?i:n*p.face),ty+(down?n:i-1),9,'crush',p.slot);
    }
  }
  // Buried by debris: break the tile around the hero, or rise out of bedrock.
  else if (solidPx(s, p.x, p.y - 7)) { const ex = Math.floor(p.x / TS), ey = Math.floor((p.y - 7) / TS); damageTile(s, ex, ey, 99, 'crush', p.slot); if (solidPx(s, p.x, p.y - 7)) { p.y -= 2; p.vy = 0; } }
  const wasAir = !p.ground, fv = p.vy;
  const drop = !!(inp & B.D) && !p.mech;
  if (under.conv && p.ground) { const v = p.vx; p.vx = under.conv * 1.1; moveBody(s, p, w, hh, drop); p.vx = v; p.ground = true; }
  const oldX = p.x;
  const hit = moveBody(s, p, w, hh, drop && (p.climb || !!(inp & B.JUMP) || onLad));
  p.x = clamp(p.x, w / 2, s.W * TS - w / 2);
  // Crossing a stride boundary keeps footsteps silent when pushing against a wall.
  const stride = p.mech > 0 ? 40 : 28, strideIndex = Math.floor(p.x / stride);
  const surface = () => p.plat ? T.STEEL : tileAt(s, Math.floor(p.x / TS), Math.floor((p.y + 1) / TS));
  if (hit & HIT.DOWN && wasAir) {
    if (fv > 3) emit(s, 'thud', p.x, p.y, { v: fv, slot: p.slot, m: surface() });
    if (p.quake) quakeLand(s, p);
  } else if (p.ground && dir && Math.abs(p.vx) > 0.5 && strideIndex !== Math.floor(oldX / stride)) {
    emit(s, 'foot', p.x, p.y, { m: surface(), slot: p.slot, alt: strideIndex & 1 });
  }
  if (p.climb && p.ground && inp & B.D) p.climb = false;

  if (p.ground || p.climb || p.wall || p.dashT > 0 || p.grap > 0) p.flip = 0;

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
  if (p.hold) { carry(s, p, inp); return; }
  if (press & B.MELEE && p.melT <= 0 && p.mech <= 0) {
    const aim = pending & B.MELEE ? pending : inp;
    p.melT = RULES.melee;
    p.melD = aim & B.D ? 2 : aim & B.U ? 1 : 0;
    emit(s, 'swing', p.x + p.face * 8, p.y - 8, { d: p.face, v: p.melD, slot: p.slot });
  }
  if (p.melT > 0) {
    p.melT--;
    if (p.melT === RULES.melee - 4) {
      // Holding the button next to somebody small turns the swing into a lift. Letting go early swings.
      const e = inp & B.MELEE && p.melD === 0 ? prey(s, p) : undefined;
      if (!e) { p.grabT = 0; melee(s, p); }
      else if (p.grabT < RULES.lift) { p.grabT++; p.melT++; }
      else { p.grabT = 0; p.melT = 0; p.hold = e.id; p.holdT = RULES.carry; e.held = p.slot + 1; e.fear = 0; e.toss = 0; e.vx = e.vy = 0; e.burst = 0; emit(s, 'grab', p.x, p.y - 18, { slot: p.slot, k: e.k }); return; }
    }
  }
  const W = WEAPONS[p.gun || h.weapon];
  if (inp & B.FIRE) {
    if (W.spin && p.spin < W.spin) p.spin++;
    if (p.cool <= 0 && (!W.spin || p.spin >= W.spin * 0.6)) fire(s, p, W);
  } else if (p.spin > 0) p.spin -= 2;
  if (press & B.SPEC && p.mech <= 0) special(s, p, pending & B.SPEC ? pending : inp);
  else if (press & B.SPEC && p.mech > 0) { p.mech = 0; p.gun = ''; p.vy = -5; p.inv = 60; s.blasts.push({ x: p.x, y: p.y - 10, r: 56, d: 14, own: p.slot, t: 14 }); }
}

function fire(s: State, p: Player, W: (typeof WEAPONS)[string]): void {
  const d = SHOTS[W.shot], boost = p.over > 0 || p.rush > 0;
  const y = p.y - (p.mech > 0 ? 17 : 7), x = p.x + p.face * (p.mech > 0 ? 12 : 7);
  if(!materialShot(s,p,p.gun||HERO[p.hero].weapon,false))for (let i = 0; i < (W.count ?? 1); i++) {
    const sp = (rnd(s) - 0.5) * (W.spread ?? 0) * 2;
    shoot(s, W.shot, x, y, p.face * d.spd * (W.count && W.count > 2 ? 0.8 + rnd(s) * 0.35 : 1), sp + (W.lift ?? 0), p.slot, p.over > 0 ? 2 : 1);
  }
  p.cool = Math.max(1, Math.floor(W.rate * (boost ? 0.55 : 1)));
  p.shotT = 6;
  if (W.recoil) p.vx -= p.face * W.recoil * (p.ground ? 0.6 : 1);
  if (WEAPONS[p.gun || HERO[p.hero].weapon].spin && !p.ground && p.vy > 0.6) p.vy -= 0.2;
  emit(s, 'shot', x + p.face * 4, y, { k: W.sfx, weapon: p.gun || HERO[p.hero].weapon, d: p.face, slot: p.slot });
  if (p.gun && p.gun !== 'mech' && --p.ammo <= 0) { p.gun = ''; emit(s, 'empty', p.x, p.y - 20); }
}

function reach(s: State, p: Player, e: Enemy, rx: number, ry: number): boolean {
  const d = ENEMIES[e.k], scale = enemyScale(s.job?.flags, d.boss);
  const dx = (e.x - p.x) * p.face, hw = d.w * scale / 2, hh = d.h * scale / 2;
  return e.hp > 0 && !e.held && dx > -8 - hw && dx < rx + hw && Math.abs(e.y - hh - (p.y - 8)) < ry / 2 + hh;
}
/** Someone small enough to lift, right in front. A raised shield prevents it. */
function prey(s: State, p: Player): Enemy | undefined {
  return s.ents.find((e) => { const d = ENEMIES[e.k]; return (d.light || e.froz > 0 && d.w < 14 && !d.mech) && e.toss <= 0 && reach(s, p, e, 18, 14); });
}
/** Sends somebody flying. The thrower gets the credit for whatever happens next. */
function toss(e: Enemy, slot: number, vx: number, vy: number): void { e.held = 0; e.toss = 100; e.by = slot; e.vx = vx; e.vy = vy; e.ground = false; e.stun = 0; e.burst = 0; e.st = 0; e.fear = 0; e.al = Math.max(e.al, 1); }

function carry(s: State, p: Player, inp: number): void {
  const e = s.ents.find((q) => q.id === p.hold);
  if (!e || e.hp <= 0 || p.mech > 0 || p.climb || p.grap > 0) { p.hold = 0; if (e) toss(e, p.slot, 0, -1); return; }
  e.x = p.x; e.y = p.y - PH - 1; e.face = p.face; e.vx = e.vy = 0;
  if (--p.holdT <= 0) { p.hold = 0; toss(e, p.slot, p.face * 1.5, -2); e.toss = 1; return; }
  if (inp & B.MELEE) return;
  p.hold = 0; p.melT = 9; p.melD = 0; p.cool = Math.max(p.cool, 8);
  const up = !!(inp & B.U), down = !!(inp & B.D);
  if (!up) e.y = p.y - 5; // From the shoulder, so a level throw meets people of any height.
  toss(e, p.slot, p.face * (up ? 3 : down ? 3.5 : 6.6) + p.vx * 0.5, up ? -6.6 : down ? 4 : -1.7);
  emit(s, 'throw', p.x + p.face * 6, p.y - 14, { slot: p.slot, d: p.face });
}

/** Ton's charge: a short run that does not stop for walls. */
function ram(s: State, p: Player): void {
  p.ram--; p.vx = p.face * 4.8;
  const x = Math.floor((p.x + p.face * 10) / TS);
  for (const y of [3, 12]) damageTile(s, x, Math.floor((p.y - y) / TS), 6, 'crush', p.slot);
  for (const e of s.ents) if (reach(s, p, e, 14, 18) && e.toss <= 0 && e.hurt <= 0) { const d = ENEMIES[e.k]; hurtEnemy(s, e, d.light ? 2 : 6, 'melee', p.slot, p.face); if (e.hp > 0 && d.light) toss(e, p.slot, p.face * 6, -3); freeze(s, 2); }
}

function melee(s: State, p: Player): void {
  const M = MELEE[p.hero], act = M.act, f = p.face, dig = has(p, 'digger') || act === 'auger';
  const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 7) / TS);
  const cells: [number, number][] = p.melD === 0 ? [[tx + f, ty]] : p.melD === 1 ? [[tx, ty - 1]] : [[tx, ty + 1]];
  if (p.melD === 0) { if (Math.abs(p.x + f * 5 - (tx + (f > 0 ? 1 : 0)) * TS) > 9) cells.unshift([tx, ty]); if (dig) cells.push([tx + f, ty - 1], [tx + f, ty + 1], [tx + 2 * f, ty]); if (act === 'piston') cells.push([tx + 2 * f, ty], [tx + 3 * f, ty]); }
  else if (dig) cells.push([tx - 1, cells[0][1]], [tx + 1, cells[0][1]], [tx, cells[0][1] + (p.melD === 1 ? -1 : 1)]);
  else if (p.melD === 2) { const e = Math.floor((p.x + (p.x - tx * TS > 8 ? 5 : -5)) / TS); if (e !== tx) cells.push([e, ty + 1]); }
  for (const [x, y] of cells) damageTile(s, x, y, M.tile, 'melee', p.slot);
  const side = p.melD === 0, cx = side ? p.x + f * 13 : p.x, cy = p.melD === 1 ? p.y - 22 : p.melD === 2 ? p.y + 4 : p.y - 8;
  if (side && p.ground && act === 'ram') p.ram = 11;
  if (side && act === 'dash') { p.dashT = 7; p.vx = f * 5.4; p.vy = 0; p.inv = Math.max(p.inv, 9); emit(s, 'dash', p.x, p.y - 6, { d: f }); }
  if (side && act === 'gust') emit(s, 'gale', p.x + f * 10, p.y - 8, { d: f });
  if (act === 'quick') p.melT = Math.min(p.melT, 4);
  let left = act === 'yank' ? 1 : 99, hits = 0;
  for (const e of s.ents) {
    const d = ENEMIES[e.k];
    if (left <= 0) break;
    if (side) {
      if (!reach(s, p, e, M.rx - 2, M.ry) || (M.rx > 40 && !solidFree(s, p, e))) continue;
    } else {
      const scale = enemyScale(s.job?.flags, d.boss), hh = d.h * scale / 2;
      if (e.hp <= 0 || e.held || Math.abs(e.x - cx) > 10 + d.w * scale / 2 || Math.abs(e.y - hh - cy) > 13 + hh) continue;
    }
    left--; hits++;
    const far = Math.abs(e.x - p.x) > 26;
    hurtEnemy(s, e, act === 'dash' && e.al < 12 ? 20 : M.dmg, act === 'torch' ? 'fire' : act === 'chain' ? 'shock' : 'melee', p.slot, f);
    if (e.hp <= 0) continue;
    if (act === 'torch' && !d.mech) e.burn = Math.max(e.burn, 160);
    if (act === 'sleep' && !d.boss) { e.stun = Math.max(e.stun, 170); emit(s, 'sleep', e.x, e.y - 20); }
    if (act === 'yank' && far && d.light) { toss(e, p.slot, -f * 5, -2.4); e.toss = 16; emit(s, 'grap', p.x, p.y - 9, { x2: e.x, y2: e.y - 8, slot: p.slot }); }
    else if (M.toss && d.light && side) toss(e, p.slot, f * M.toss, -(M.lift ?? 2));
  }
  if (act === 'chain' && hits) {
    let n = 2, x = cx, y = cy;
    for (const e of s.ents) if (n > 0 && e.hp > 0 && e.hurt <= 0 && len(e.x - x, e.y - 8 - y) < 70) { n--; emit(s, 'arc', x, y, { x2: e.x, y2: e.y - 8 }); hurtEnemy(s, e, 3, 'shock', p.slot, f); x = e.x; y = e.y - 8; }
  }
  if (hits) { emit(s, 'whack', cx, cy, { h: p.hero, d: f }); scare(s, p.x, p.y, 60, 60); }
  for (const q of s.shots) if (q.own < 0 && Math.abs(q.x - cx) < 18 && Math.abs(q.y - cy) < 14) { q.own = p.slot; q.last = 0; q.vx = f * Math.max(4, Math.abs(q.vx) * 1.5); q.vy *= 0.3; q.mul = 2; q.life = Math.max(q.life, 40); emit(s, 'parry', q.x, q.y); }
  for (const o of s.props) if (o.hp > 0 && Math.abs(o.x - cx) < 18 && Math.abs(o.y - 8 - cy) < 20) {
    if (o.k === 'barrel') { o.vx = f * 4.5; o.vy = -2.4; o.on = true; o.by = p.slot; }
    else if (o.k === 'target' || o.k === 'crate') { o.hp -= 5; if (o.hp <= 0) o.n = p.slot; }
    else if (o.k === 'roller' || o.k === 'tank') hitProp(s, o, 9, p.slot, f);
  }
}
/** Long melees need a clear line. */
const solidFree = (s: State, p: Player, e: Enemy): boolean => { for (let x = 10; x < Math.abs(e.x - p.x); x += 10) if (solidPx(s, p.x + p.face * x, p.y - 8)) return false; return true; };

function special(s: State, p: Player, inp: number, override?:string): void {
  const h = HERO[p.hero];
  if (p.spec <= 0) { emit(s, 'nope', p.x, p.y - 20); return; }
  const x = p.x + p.face * 6, y = p.y - 9, up = !!(inp & B.U), f = p.face, own = p.slot;
  if(!override&&s.job?.mode!=='weekly'&&inp&B.VARIANT&&((inp>>10)&7)>=3){specialist(s,p);p.spec--;return}
  const spec=override??h.spec;
  const toss = (k: string, vx: number, vy: number) => shoot(s, k, x, y, f * vx + p.vx * 0.4, up ? vy - 2.2 : vy, own);
  switch (spec) {
    case 'polarity': magnet(s,p,true); break;
    case 'pour':
      concrete(s,p,false);
      for(let j=-4;j<=4;j++)for(let i=-3;i<=2;i++){
        const at=(Math.floor(p.y/TS)+i)*s.W+Math.floor(p.x/TS)+j;
        if(s.t[at]===T.CONCRETE)s.hp[at]=24;
      }
      break;
    case 'hose':
      p.vy=-6;p.vx=f*5;p.ground=false;p.burn=0;p.jet+=75;
      s.fires=s.fires.filter(q=>Math.abs(q.x*TS-p.x)>90||Math.abs(q.y*TS-p.y)>80);
      emit(s,'jet',p.x,p.y);break;
    case 'audit':
      for(const e of s.ents)if(!ENEMIES[e.k].boss && Math.abs(e.x-x)<220 && Math.abs(e.y-y)<128){
        e.cloak=false;e.stun=Math.max(e.stun,120);emit(s,'get',e.x,e.y-20,{s:ENEMIES[e.k].name});
      }
      break;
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
  if (['dynamite', 'molotov', 'sticky', 'rockets', 'brace', 'bore'].includes(h.spec)) {
    emit(s, 'special', x, y, { k: h.spec, slot: own });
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
  if (gameplayTick(s) % 5) return;
  const d = p.vx > 0.3 ? 1 : p.vx < -0.3 ? -1 : 0, x0 = Math.floor((p.x - MW / 2) / TS), x1 = Math.floor((p.x + MW / 2 - 1) / TS);
  const y0 = Math.floor((p.y - MH - (p.vy < 0 ? 4 : 0)) / TS), y1 = Math.floor((p.y - 2) / TS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) damageTile(s, x, y, 4, 'crush', p.slot);
    if (d) damageTile(s, Math.floor((p.x + d * (MW / 2 + 5)) / TS), y, 4, 'crush', p.slot);
  }
}
export function enterMech(s: State, p: Player): void { p.mech = has(p,'rigging') ? 36 : 24; p.gun = 'mech'; p.climb = false; p.inv = 40; emit(s, 'mech', p.x, p.y); void PW; }
export { ignite, explode };
