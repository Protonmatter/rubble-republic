import {T} from './tiles.ts';
import { MOD } from '../content/break.ts';
import { gameplayTick } from './state.ts';
// Enemy perception and behaviour. Data lives in content/enemies.ts.
import { TS, approach, clamp, len, rnd, sign } from './math.ts';
import { MATS } from './tiles.ts';
import { emit, freeze, type Enemy, type Player, type State } from './state.ts';
import { HIT, damageTile, los, moveBody, solidPx, tileAt } from './world.ts';
import { WILD, aim, has, hitPlayer, hurtEnemy, killEnemy, ph, pw, shoot } from './combat.ts';
import { ENEMIES, type EnemyDef } from '../content/enemies.ts';
import { SHOTS } from '../content/weapons.ts';
import { stepBoss } from './bosses.ts';

export function spawnEnemy(s: State, k: string, x: number, y: number, face = -1): Enemy {
  const d = ENEMIES[k];
  if (!d) throw new Error(`Unknown enemy ${k}`);
  const n = s.players.filter((p) => p.on).length || 1;
  const hp = d.boss ? Math.round(d.hp * (1 + 0.55 * (n - 1)) * (s.rules.diff === 0 ? 0.75 : s.rules.diff === 2 ? 1.2 : 1)) : d.hp*(((s.job?.flags??0)&MOD.giant)?2:1);
  const e: Enemy = {
    id: s.nid++, k, x, y, vx: 0, vy: 0, ground: false, plat: 0, hp, max: hp, face, al: 0, lost: 0, cool: 40, burst: 0, t: Math.floor(rnd(s) * 90), st: 0,
    froz: 0, stun: 0, burn: 0, cloak: d.ai === 'cloaker', down: 0, a: 0, b: d.boss ? y : 0, hurt: 0, src: d.boss ? x : 0, fear: 0, run: 0, toss: 0, by: -1, held: 0, mark: false,
  };
  if (d.ai === 'dummy') { e.rackX = x; e.rackY = y; }
  s.ents.push(e);
  return e;
}

const seen = (s: State, e: Enemy, d: EnemyDef, p: Player): boolean => {
  if (p.cloak > 0) return false;
  const dx = p.x - e.x, dy = p.y - e.y, q = len(dx, dy);
  if (q > Math.min(300, (d.range ?? 200) * 1.25)) return false; // Nobody shoots from beyond the edge of the screen.
  if (e.al === 0 && q > 56 && sign(dx) !== e.face && !d.fly) return false;
  return q < 26 || los(s, e.x, e.y - d.h * 0.7, p.x, p.y - ph(p) / 2);
};

export function nearest(s: State, x: number, y: number): Player | undefined {
  let best: Player | undefined, q = 1e9;
  for (const p of s.players) if (p.on && p.alive && !p.out) { const n = len(p.x - x, p.y - y); if (n < q) { q = n; best = p; } }
  return best;
}

export function stepEnemies(s: State): void {
  const react = s.rules.diff === 0 ? 1.5 : s.rules.diff === 2 ? 0.7 : 1;
  const fields=s.props.filter(o=>o.hp>0&&['pocket','flare','decoy'].includes(o.k));
  const slow = s.slow > 0 && gameplayTick(s) % 3 !== 0;
  for (const e of s.ents) {
    if (e.hp <= 0) continue;
    const d = ENEMIES[e.k];
    if (e.hurt > 0) e.hurt--;
    if (e.held) { const q = s.players[e.held - 1]; if (q.on && q.alive && q.hold === e.id) continue; e.held = 0; }
    if (e.toss > 0) {
      flight(s, e, d);
      if (d.ai === 'dummy') e.st = 60;
      continue;
    }
    // Return thrown targets even if the crew has left the range. Keep their entity IDs.
    if (d.ai === 'dummy' && e.st > 0 && --e.st === 0) {
      e.x = e.rackX!; e.y = e.rackY!; e.hp = e.max;
      e.vx = e.vy = e.stun = e.froz = e.burn = e.plat = 0;
      e.by = -1;
    }
    if(e.visible)e.visible--;
    let p = nearest(s, e.x, e.y);
    const field=!d.boss&&!e.mark&&fields.find(o=>Math.hypot(e.x-o.x,e.y-o.y)<(o.k==='pocket'?110:162));
    if(field&&field.k==='pocket'){if(s.tick%3)continue}
    else if(field&&p)p={...p,x:field.x,y:field.y,cloak:0};
    const wake = d.boss ? s.bossOn : !!p && Math.abs(p.x - e.x) < 440 && Math.abs(p.y - e.y) < 300;
    if (!wake && (e.ground || d.fly || d.ai === 'nest')) continue;
    if (slow) continue;
    if(e.k==='pointsman'||e.k==='patcher'){
      const phase=s.time%240;
      if(phase===160)emit(s,'get',e.x,e.y-22,{s:e.k==='patcher'?'WELD':'SWITCH'});
      if(phase===215&&!e.stun&&!e.froz){
        if(e.k==='pointsman'){
          for(const v of s.plats)if(v.k==='rail'){v.dir=-v.dir;v.wait=0}
          emit(s,'whistle',e.x,e.y)
        }else if(!e.b){
          const x=Math.floor(e.x/16)+e.face*2,y=Math.floor((e.y-2)/16),n=y*s.W+x;
          if(x>1&&x<s.W-2&&!s.t[n]&&Math.abs(x*16-s.ex)>64&&!s.props.some(o=>Math.abs(o.x-x*16)<31)&&!s.players.some(q=>q.on&&Math.abs(q.x-x*16)<32)){
            s.t[n]=T.CONCRETE;s.hp[n]=5;e.b=1;emit(s,'clang',x*16,y*16)
          }
        }
      }
    }
    if (e.burn > 0) { if (d.fear && e.fear < 6) { if (!e.fear) emit(s, 'panic', e.x, e.y - 20, { k: e.k }); e.fear = 24; e.run = e.run || -e.face; } e.burn--; if (e.burn % 26 === 0) { e.hp -= d.boss ? 0 : 1; emit(s, 'singe', e.x, e.y - 8); if (e.hp <= 0) { killEnemy(s, e, 'fire', -1, 0); continue; } } }
    for (const f of s.fires) if (!d.boss && Math.abs(f.x * TS + 8 - e.x) < 12 && Math.abs(f.y * TS + 12 - e.y) < 12) { if (d.res?.fire !== 0 && !d.mech) e.burn = Math.max(e.burn, 60); break; }
    if (e.down > 0) { if (--e.down === 0) { emit(s, 'rise', e.x, e.y); } e.vx = approach(e.vx, 0, 0.15); e.vy = Math.min(e.vy + 0.29 * s.mods.grav, 6.5); moveBody(s, e, d.w, d.h); continue; }
    if (e.froz > 0 || e.stun > 0) {
      if (e.froz > 0) e.froz--; if (e.stun > 0) e.stun--;
      e.vx = approach(e.vx, 0, 0.1);
      if (!d.boss) { e.vy = Math.min(e.vy + 0.29, 6.5); moveBody(s, e, d.w, d.h); }
      if (!d.boss) continue;
    }
    if(e.k==='miner' && p && e.ground && Math.abs(e.x-p.x)<180 && gameplayTick(s)%20===0){
      damageTile(s,Math.floor((e.x+Math.sign(p.x-e.x)*13)/TS),Math.floor((e.y-8)/TS),6,'crush',-1);
    }
    if(e.k==='surveyor' && e.ground && s.shots.some(b=>b.own>=0&&b.own<4&&Math.abs(b.x-e.x)<54&&Math.abs(b.y-e.y)<19))e.vy=-3.8;
    if (d.boss) { if (p) stepBoss(s, e, d, p); touchPlayers(s, e, d); continue; }
    if (e.fear > 0) flee(s, e, d); else if (p) think(s, e, d, p, react);
    if (d.fly && !(e.k === 'jet' && e.stun > 0)) { e.x += e.vx; e.y += e.vy; if (solidPx(s, e.x, e.y - 4) || solidPx(s, e.x, e.y - d.h)) { e.x -= e.vx; e.y -= e.vy; e.vx *= -0.7; e.vy = e.vy > 0 ? -0.8 : 0.8; if (solidPx(s, e.x, e.y - d.h / 2)) e.y -= 1; } }
    else if (d.ai !== 'nest' && !(d.ai === 'burrow' && e.st === 1) && d.ai !== 'crawler') {
      e.vy = Math.min(e.vy + 0.29 * s.mods.grav, 6.5);
      const vx = e.vx, hit = moveBody(s, e, d.w, d.h);
      if (hit & (HIT.L | HIT.R) && e.ground) { e.vx = 0; if (Math.abs(vx) > 0.2 && !solidPx(s, e.x + sign(vx) * (d.w / 2 + 3), e.y - TS - 4)) { e.vy = -4.1; e.b = vx; } else e.a = 1; }
      else if (!e.ground && e.vx === 0 && e.b && d.ai !== 'tele') { e.vx = e.b * 0.8; }
      if (e.ground) e.b = 0;
      const k = MATS[tileAt(s, Math.floor(e.x / TS), Math.floor((e.y - 3) / TS))];
      if (k.deadly && e.vy >= 0 && !(k.name === 'acid' && d.res?.acid === 0)) { killEnemy(s, e, k.fluid ? 'fire' : 'crush', -1, 0); continue; }
      if (e.ground && MATS[tileAt(s, Math.floor(e.x / TS), Math.floor((e.y + 2) / TS))].bounce) e.vy = -7;
    }
    if (e.y > s.H * TS + 40) { killEnemy(s, e, 'crush', -1, 0); continue; }
    touchPlayers(s, e, d);
  }
  s.ents = s.ents.filter((e) => e.hp > 0);
}

/** Someone thrown or knocked off a height. Hurts whatever is hit. */
function flight(s: State, e: Enemy, d: EnemyDef): void {
  e.toss--;
  const vx = e.vx, vy = e.vy + 0.27 * s.mods.grav, v = len(vx, vy), dir = sign(vx) || e.face;
  e.vy = Math.min(vy, 7.5);
  const hit = moveBody(s, e, d.w, d.h);
  if (e.burn > 0) e.burn--;
  if (v > 2.4) for (const o of s.ents) {
    const f = ENEMIES[o.k];
    if (o === e || o.hp <= 0 || o.held || o.down > 0 || o.hurt > 0 || Math.abs(o.x - e.x) > (d.w + f.w) / 2 + 2 || o.y < e.y - d.h || o.y - f.h > e.y) continue;
    emit(s, 'smack', e.x, e.y - 8);
    hurtEnemy(s, o, 5, 'crush', e.by, dir);
    if (o.hp > 0 && f.light) { o.toss = 40; o.by = e.by; o.vx = vx * 0.6; o.vy = -2.4; o.ground = false; }
    freeze(s, 3);
    hurtEnemy(s, e, 2, 'crush', e.by, -dir);
    if (e.hp <= 0) return;
  }
  let slam = 0;
  if (hit & (HIT.L | HIT.R) && Math.abs(vx) > 2.2) {
    for (const y of [4, 12]) damageTile(s, Math.floor((e.x + dir * (d.w / 2 + 3)) / TS), Math.floor((e.y - y) / TS), 3, 'crush', e.by);
    e.vx = -dir * 1.2; slam = 4;
  }
  if (hit & HIT.DOWN) { if (vy > 4.8 || Math.abs(vx) > 4) slam = 4; e.toss = 0; e.stun = 46; e.vx = vx * 0.4; }
  if (slam) { emit(s, 'smack', e.x, e.y - 8); hurtEnemy(s, e, slam, 'crush', e.by, dir); }
  if (e.y > s.H * TS + 40) killEnemy(s, e, 'crush', e.by, 0);
}
/** Blind panic: runs from the cause, ignores ledges, trips, and fires at nothing in particular. */
function flee(s: State, e: Enemy, d: EnemyDef): void {
  if (--e.fear <= 0) { e.vx *= 0.5; e.run = 0; return; }
  if (e.a) { e.a = 0; e.run = -e.run; }
  e.face = e.run || 1; e.t++;
  if (!e.ground) return;
  e.vx = approach(e.vx, e.face * (1.1 + d.spd * 0.9), 0.22);
  if (e.fear % 30 === 0 && rnd(s) < 0.16) { e.stun = 38; e.vy = -1.8; emit(s, 'trip', e.x, e.y); return; }
  if (d.shot && e.fear % 19 === 7 && rnd(s) < 0.45) {
    const f = rnd(s) < 0.5 ? 1 : -1, k = d.shot === 'eflame' || d.shot === 'erocket' || d.shot === 'egrenade' ? 'epellet' : d.shot;
    shoot(s, k, e.x + f * 8, e.y - d.h * 0.6, f * SHOTS[k].spd, (rnd(s) - 0.6) * 2.4, WILD);
    s.shots[s.shots.length - 1].last = e.id;
    emit(s, 'eshot', e.x + f * 8, e.y - d.h * 0.6, { k, d: f });
  }
}

function touchPlayers(s: State, e: Enemy, d: EnemyDef): void {
  if (e.froz > 0 || e.hp <= 0) return;
  for (const p of s.players) {
    if (!p.on || !p.alive || p.out) continue;
    if (Math.abs(p.x - e.x) > (pw(p) + d.w) / 2 - 1 || p.y < e.y - d.h || p.y - ph(p) > e.y) continue;
    if (p.vy > 1 && p.y < e.y - d.h * 0.35 && (has(p, 'stomp') || p.mech > 0) && !(d.boss && p.inv > 0)) { hurtEnemy(s, e, 8, 'crush', p.slot, p.face); p.vy = -4.6; p.inv = Math.max(p.inv, 14); emit(s, 'stomp', p.x, p.y); continue; }
    if (p.mech > 0 && !d.boss) { if (gameplayTick(s) % 10 === 0) hurtEnemy(s, e, 3, 'crush', p.slot, p.face); continue; }
    if (d.contact && e.stun <= 0 && e.al >= 1) hitPlayer(s, p, 'melee', sign(p.x - e.x));
  }
}

const ledge = (s: State, e: Enemy, d: EnemyDef, dir: number): boolean => {
  const x = e.x + dir * (d.w / 2 + 4);
  for (let i = 0; i < 3; i++) if (solidPx(s, x, e.y + 4 + i * TS) || MATS[tileAt(s, Math.floor(x / TS), Math.floor((e.y + 4 + i * TS) / TS))].oneway) return false;
  return true;
};
/** Walks towards dir. Stops at ledges. */
function walk(s: State, e: Enemy, d: EnemyDef, dir: number, v: number): void {
  if (e.ground && dir && ledge(s, e, d, dir)) { e.vx = approach(e.vx, 0, 0.3); e.a = 1; return; }
  if (e.ground) e.vx = approach(e.vx, dir * v, 0.18);
}
function shot(s: State, e: Enemy, d: EnemyDef, p: Player, aimed: boolean): void {
  const y = e.y - d.h * 0.55, x = e.x + e.face * (d.w / 2 + 2), k = d.shot!;
  emit(s, 'eshot', x, y, { k, d: e.face });
  if (aimed) aim(s, k, x, y, p.x, p.y - ph(p) / 2, 0.3);
  else shoot(s, k, x, y, e.face * SHOTS[k].spd, (rnd(s) - 0.5) * (k === 'eflame' ? 1 : 0.4), -1);
}

function think(s: State, e: Enemy, d: EnemyDef, p: Player, rm: number): void {
  const react = Math.round((d.react ?? 30) * rm), dx = p.x - e.x, dy = p.y - e.y, q = len(dx, dy), dir = sign(dx) || 1;
  const see = seen(s, e, d, p);
  if (d.ai === 'dummy') { e.vx = approach(e.vx, 0, 0.2); return; }
  if (see) { if (e.al === 0) { emit(s, 'alert', e.x, e.y - d.h - 6); if (d.fear && e.ground) e.vy = -2; } if (e.al < react) e.al++; e.lost = 0; }
  else if (e.al > 0 && ++e.lost > 200) { e.al = 0; e.lost = 0; }
  const hot = e.al >= react;
  if (e.cool > 0) e.cool--;
  e.t++;
  const patrol = () => {
    if (e.a) { e.face = -e.face; e.a = 0; e.vx = 0; }
    if (e.al > 0) { e.vx = approach(e.vx, 0, 0.2); e.face = dir; return; }
    if (e.t % 260 > 170) e.vx = approach(e.vx, 0, 0.1); else walk(s, e, d, e.face, d.spd * 0.5);
  };
  /** Runs a burst once it started. Returns true while busy. */
  const firing = (aimed: boolean, gap: number): boolean => {
    if (e.burst <= 0) return false;
    e.vx = approach(e.vx, 0, 0.25);
    if (e.st > 0) { e.st--; return true; }
    shot(s, e, d, p, aimed); e.burst--; e.st = gap;
    if (e.burst <= 0) e.cool = Math.round((d.rate ?? 80) * (0.8 + rnd(s) * 0.5));
    return true;
  };
  const start = (tell = 15) => { e.burst = d.burst ?? 1; e.st = Math.round(tell * rm); emit(s, 'tell', e.x + e.face * d.w * 0.5, e.y - d.h * 0.6); };

  switch (d.ai) {
    case 'walker': case 'shield': {
      if (firing(e.k === 'wrecker', 8)) return;
      if (!hot) return patrol();
      e.a = 0;
      if (d.ai !== 'shield' || e.t % 34 === 0) e.face = dir;
      if (see && Math.abs(dy) < 22 && Math.abs(dx) < d.range! && e.cool <= 0 && e.face === dir) return start();
      const want = d.ai === 'shield' ? 46 : 80;
      if (Math.abs(dx) > want) walk(s, e, d, dir, d.spd); else if (e.k === 'skier') walk(s, e, d, e.t % 160 < 80 ? 1 : -1, d.spd); else e.vx = approach(e.vx, 0, 0.2);
      return;
    }
    case 'thrower': {
      if (firing(true, 16)) return;
      if (!hot) return d.spd ? patrol() : void (e.vx = 0);
      e.face = dir; e.a = 0;
      if (see && q < d.range! && e.cool <= 0) return start(20);
      if (d.spd && q < 60) walk(s, e, d, -dir, d.spd); else e.vx = approach(e.vx, 0, 0.2);
      return;
    }
    case 'flamer': {
      if (firing(false, 2)) return;
      if (!hot) return patrol();
      e.face = dir; e.a = 0;
      if (see && Math.abs(dy) < 20 && Math.abs(dx) < d.range! && e.cool <= 0) return start(18);
      if (Math.abs(dx) > 40) walk(s, e, d, dir, d.spd); else e.vx = approach(e.vx, 0, 0.2);
      return;
    }
    case 'sniper': {
      e.vx = approach(e.vx, 0, 0.2);
      if (!hot || !see) { e.st = 0; return; }
      e.face = dir;
      if (e.cool <= 0) { if (e.st === 0) emit(s, 'laze', e.x, e.y - 10); e.st++; if (e.st > 46 * rm) { shot(s, e, d, p, true); e.st = 0; e.cool = d.rate!; } }
      return;
    }
    case 'turret': {
      if (firing(true, 9)) return;
      if (hot && see) { e.face = dir; if (e.cool <= 0) start(18); }
      return;
    }
    case 'bomber': {
      if (e.st > 0) { e.vx = approach(e.vx, 0, 0.1); if (++e.st > 26) { e.hp = 0; emit(s, 'gib', e.x, e.y - 8, { k: e.k, d: 0, ty: 'blast' }); s.blasts.push({ x: e.x, y: e.y - 8, r: 42, d: 9, own: -1, t: 1 }); } return; }
      if (!hot) return patrol();
      e.face = dir; e.a = 0; if (e.ground) { e.vx = approach(e.vx, dir * d.spd, 0.2); if (ledge(s, e, d, dir)) e.vy = -4; }
      if (q < 24) { e.st = 1; emit(s, 'beep', e.x, e.y - 20); }
      return;
    }
    case 'rush': {
      if (!hot) return patrol();
      e.a = 0; e.face = dir;
      if (e.ground) { e.vx = approach(e.vx, dir * d.spd, 0.16); if (Math.abs(dx) < 62 && Math.abs(dx) > 24 && e.cool <= 0 && e.k !== 'retiree') { e.vy = -3.4; e.vx = dir * d.spd * 1.25; e.cool = 60; } else if (dy > -30 && ledge(s, e, d, dir)) e.vy = -3.8; }
      return;
    }
    case 'leech': {
      if (!hot) return patrol();
      e.face = dir;
      if (e.ground) { e.vx = approach(e.vx, 0, 0.3); if (e.cool <= 0) { e.vy = -4.6; e.vx = clamp(dx / 30, -2.6, 2.6); e.cool = 54; e.ground = false; } }
      return;
    }
    case 'medic': {
      const m = s.ents.find((o) => o !== e && o.hp > 0 && o.hp < o.max && !ENEMIES[o.k].boss && !ENEMIES[o.k].mech && len(o.x - e.x, o.y - e.y) < 180);
      if (m) { const md = sign(m.x - e.x); e.face = md || e.face; if (Math.abs(m.x - e.x) > 26) walk(s, e, d, md, d.spd * 1.5); else { e.vx = 0; if (e.cool <= 0) { m.hp = Math.min(m.max, m.hp + 2); m.burn = 0; if (m.down > 1) m.down = 1; e.cool = 40; emit(s, 'heal', m.x, m.y - 14); } } return; }
      if (!hot) return patrol();
      e.face = -dir; walk(s, e, d, -dir, d.spd);
      return;
    }
    case 'fly': {
      if (e.stun > 0) return;
      if (e.b === 0) e.b = e.y;
      const bob = ((e.t >> 4) % 4 < 2 ? 1 : -1) * 0.18;
      if (!hot) { e.vx = approach(e.vx, e.face * d.spd * 0.35, 0.05); if (e.t % 170 === 0) e.face = -e.face; e.vy = approach(e.vy, bob, 0.05); return; }
      e.face = dir;
      if (e.burst > 0) { e.vx *= 0.9; e.vy *= 0.9; if (e.st > 0) e.st--; else { shot(s, e, d, p, true); e.burst--; e.st = 9; if (e.burst <= 0) e.cool = d.rate!; } return; }
      const tx = p.x - dir * 84, ty = p.y - 10 - (e.id % 4) * 14; // Low enough to shoot from the ground or with one jump.
      e.vx = approach(e.vx, clamp((tx - e.x) * 0.03, -d.spd, d.spd), 0.07); e.vy = approach(e.vy, clamp((ty - e.y) * 0.04, -d.spd, d.spd) + bob, 0.07);
      if (see && e.cool <= 0 && q < d.range!) start();
      return;
    }
    case 'burrow': {
      // st 0: surfaced. st 1: digging towards the player. st 2: about to burst out.
      if (e.st === 0) { if (!hot) return patrol(); e.vx = approach(e.vx, 0, 0.1); if (e.cool <= 0 && e.ground) { e.st = 1; e.t = 0; emit(s, 'dig', e.x, e.y); } return; }
      e.x += clamp(dx, -d.spd, d.spd); e.vx = 0; e.vy = 0;
      if (e.t % 8 === 0) emit(s, 'dig', e.x, e.y);
      let g = Math.floor(p.y / TS) - 1; while (g < s.H && !solidPx(s, e.x, g * TS + 2)) g++;
      e.y = approach(e.y, g * TS, 3);
      if ((Math.abs(dx) < 10 && e.t > 50) || e.t > 200) { e.st = 0; e.vy = -5.4; e.y -= 2; e.cool = 100; e.ground = false; emit(s, 'burst', e.x, e.y); }
      return;
    }
    case 'cloaker': {
      if (!hot) { e.cloak = true; return patrol(); }
      e.cloak = q > 54; e.face = dir; e.a = 0;
      if (e.ground) { e.vx = approach(e.vx, dir * d.spd, 0.14); if (ledge(s, e, d, dir) && dy > -20) e.vy = -3.8; }
      return;
    }
    case 'crawler': return crawl(s, e, d);
    case 'nest': {
      if (!hot && q > 260) return;
      if (e.t % d.rate! === 0) { const n = s.ents.filter((o) => o.src === e.id && o.hp > 0).length; if (n < 4) { const m = spawnEnemy(s, 'mite', e.x, e.y - 14, dir); m.vy = -3.6; m.vx = dir * 1.4; m.src = e.id; m.al = 6; emit(s, 'spawnmite', e.x, e.y - 14); } }
      return;
    }
    case 'tele': {
      e.vx = 0; e.face = dir;
      if (firing(true, 12)) return;
      if (!hot) return;
      if (e.cool <= 0 && see) { start(20); return; }
      if (e.t % 150 === 0 || (q < 44 && e.t % 40 === 0)) {
        for (let i = 0; i < 8; i++) {
          const nx = p.x + (rnd(s) < 0.5 ? -1 : 1) * (60 + rnd(s) * 90); let ny = p.y - 60;
          for (let j = 0; j < 9 && !solidPx(s, nx, ny + 1); j++) ny += TS;
          ny = Math.floor(ny / TS) * TS;
          if (solidPx(s, nx, ny + 2) && !solidPx(s, nx, ny - 3) && !solidPx(s, nx, ny - 17)) { emit(s, 'tele', e.x, e.y - 9); e.x = nx; e.y = ny; e.vy = 0; emit(s, 'tele', nx, ny - 9); e.cool = Math.max(e.cool, 26); break; }
        }
      }
      return;
    }
    case 'heavy': {
      if (firing(true, 14)) return;
      if (!hot) return patrol();
      e.face = dir; e.a = 0;
      if (see && e.cool <= 0) return start(24);
      if (Math.abs(dx) > 60 && e.ground) { e.vx = approach(e.vx, dir * d.spd, 0.06); if (gameplayTick(s) % 24 === 0) emit(s, 'step', e.x, e.y); }
      return;
    }
    case 'jumper': {
      if (firing(true, 9)) return;
      if (!hot) return patrol();
      e.face = dir; e.a = 0;
      if (see && e.cool <= 0 && e.t % 2 === 0) return start();
      if (e.ground && e.t % 70 === 0) { e.vy = -5; e.vx = dir * d.spd * (Math.abs(dx) > 90 ? 1.8 : -1.2); e.ground = false; } else if (e.ground) e.vx = approach(e.vx, 0, 0.12);
      return;
    }
  }
}

/** Hugs surfaces. a holds the surface normal: 0 floor, 1 right wall, 2 ceiling, 3 left wall. */
function crawl(s: State, e: Enemy, d: EnemyDef): void {
  const N = [[0, -1], [-1, 0], [0, 1], [1, 0]], cy = () => e.y - d.h / 2;
  const n = N[e.a & 3], tx = -n[1] * e.face, ty = n[0] * e.face;
  const under = solidPx(s, e.x - n[0] * (d.h / 2 + 3), cy() - n[1] * (d.h / 2 + 3));
  if (!under) {
    if (e.st > 14) { e.vy = Math.min(e.vy + 0.29, 6); e.a = 0; moveBody(s, e, d.h, d.h); if (e.ground) e.st = 0; return; }
    e.st++; e.a = (e.a + (e.face > 0 ? 3 : 1)) & 3;
    const m = N[e.a & 3]; e.x -= m[0] * 3; e.y -= m[1] * 3; e.x += tx * 2; e.y += ty * 2; return;
  }
  e.st = Math.max(0, e.st - 1); e.vy = 0;
  if (solidPx(s, e.x + tx * (d.w / 2 + 1), cy() + ty * (d.w / 2 + 1))) { e.a = (e.a + (e.face > 0 ? 1 : 3)) & 3; return; }
  e.x += tx * d.spd; e.y += ty * d.spd;
}
