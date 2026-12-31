import {powered} from './state.ts';
import {MACHINES} from '../content/targets.ts';
import { gameplayTick } from './state.ts';
// Interactive objects: captives, checkpoints, goals, traps, vehicles, hub furniture.
import { TS, approach, clamp, len, rint, rnd, sign } from './math.ts';
import { MATS, T } from './tiles.ts';
import { B, emit, freeze, hazardPhase, type Player, type Prop, type State } from './state.ts';
import { damageTile, ignite, moveBody, scare, solidPx, tileAt, wake } from './world.ts';
import { SHOOTABLE, explode, has, hitPlayer, hitProp, hurtEnemy, killPlayer, maxSpec, ph, pw, shoot } from './combat.ts';
import { enterMech, pickHero, setHero, spawnPlayer } from './players.ts';
import { ENEMIES } from '../content/enemies.ts';
import { WEAPONS } from '../content/weapons.ts';
import { cratesFor, hatsFor, heroesFor, perksFor, powersFor, unlockedTo } from '../content/campaign.ts';

const near = (p: Player, o: Prop, rx: number, ry = 26): boolean => p.on && p.alive && !p.out && Math.abs(p.x - o.x) < rx && Math.abs(p.y - ph(p) / 2 - (o.y - o.h / 2)) < ry;
const drop = (s: State, k: string, x: number, y: number): void => { s.picks.push({ id: s.nid++, k, x, y, vy: -3, t: 0 }); };

export function lootFor(s: State): string {
  const cleared=s.job?.mode==='weekly'?[]:s.cleared;
  const w = cratesFor(cleared), p = powersFor(cleared).filter((k) => k !== 'mech');
  return w.length && rnd(s) < 0.55 ? w[rint(s, 0, w.length - 1)] : p[rint(s, 0, p.length - 1)];
}

function rescue(s: State, p: Player, o: Prop): void {
  if (!s.rescuedIds.includes(o.id)) {
    s.rescuedIds = [...s.rescuedIds, o.id]; s.saved++; p.rescues++; p.score += 50;
  }
  if (o.s === 'detour' || s.mission === 1) s.contract = true;
  const down = s.players.find((q) => q.on && !q.alive && q.lives <= 0);
  emit(s, 'rescue', o.x, o.y - 10, { slot: p.slot, s: down ? 'BACK IN THE FIGHT' : s.rules.diff === 2 ? 'RESCUED' : '+1 LIFE' });
  if (o.s === 'vip') s.done++;
  if (down) { s.revives++; down.lives = 0; setHero(down, pickHero(s, down)); spawnPlayer(s, down, o.x, o.y); }
  else {
    if (s.rules.diff !== 2) p.lives = Math.min(9, p.lives + 1);
    const steward = has(p, 'steward');
    if (!s.job?.hero && !s.rules.lock && p.mech <= 0) { setHero(p, pickHero(s, p)); emit(s, 'swap', p.x, p.y - 8, { slot: p.slot, h: p.hero }); }
    if (steward) p.spec = maxSpec(p) + 1;
    p.inv = Math.max(p.inv, 40);
  }
}

const killBox = (s: State, x0: number, y0: number, x1: number, y1: number, type: 'crush' | 'shock', dmg = 99, own = -1, crewTnt=false): void => {
  for (const p of s.players) if (p.on && p.alive && p.x + pw(p) / 2 > x0 && p.x - pw(p) / 2 < x1 && p.y > y0 && p.y - ph(p) < y1) hitPlayer(s, p, type, 0);
  for (const e of s.ents) { const d = ENEMIES[e.k]; if (!d.boss && e.hp > 0 && e.x + d.w / 2 > x0 && e.x - d.w / 2 < x1 && e.y > y0 && e.y - d.h < y1) {
    const hp=e.hp;
    hurtEnemy(s, e, dmg, type, own >= 0 && own < 4 ? own : -1, 0);
    if(crewTnt && e.wave && e.hp < hp)s.contract=true;
  } }
};

// A checkpoint rebuilds the carriages at their origins. Restore the chosen
// destination and speed without simulating another switch throw.
export function routeFreight(s: State, route: number, switching: boolean): void {
  for (const car of s.plats) if (car.k === 'rail') {
    car.by = (route === 1 ? 14 : 21) * TS;
    car.spd = 1.75;
    if (switching) {
      car.dir = -car.dir;
      car.wait = 0;
    }
  }
}

export function stepProps(s: State): void {
  const fast = (p: Player) => (p.perk === 'fastplant' ? 2 : 1);
  // Something breakable that is hit after its turn stays one more tick, so that it still counts or blows up.
  const seen = new Set<Prop>();
  for (const o of s.props) {
    switch (o.k) {
      case 'cap': {
        const p = s.players.find((q) => near(q, o, 14));
        if (p) { o.t += fast(p); if (o.t > 16) { o.hp = 0; rescue(s, p, o); } } else o.t = Math.max(0, o.t - 1);
        fall(s, o); break;
      }
      case 'cp': // Only a vertical escape can use height instead of reaching the flag.
        fall(s, o);
        // A forward checkpoint would respawn the rig beyond an unfinished link.
        if(s.mission===47&&s.props.some(q=>q.k==='target'&&q.hp>0&&q.x<o.x))break;
        if (!o.on && s.players.some((q) => near(q, o, 16, 40) || (s.chK && s.chD === 'up' && (s.mission===23||s.mission===32) && q.on && q.alive && q.y < o.y - 4))) { o.on = true; s.cp = o.n; s.cpx = o.x; s.cpy = o.y; for (const q of s.players) if (q.on && q.alive) q.spec = Math.max(q.spec, maxSpec(q)); emit(s, 'cp', o.x, o.y - 20); }
        break;
      case 'spire': {
        fall(s, o);
        if (o.on) { if (o.t === 1) topple(s, o); if (o.t > 0 && --o.t % 9 === 0 && o.t > 40) emit(s, 'boom', o.x + (rnd(s) - 0.5) * 30, o.y - rnd(s) * 90, { r: 20 }); break; }
        const p = s.players.find((q) => near(q, o, 22, 40) && q.ground);
        if (p) { p.work = 2; o.n += fast(p); if (o.n % 10 === 0) emit(s, 'tick', o.x, o.y - 10); if (o.n >= 80) { o.on = true; o.s = p.x > o.x ? 'L' : 'R'; o.t = 90; s.done++; p.score += 200; emit(s, 'planted', o.x, o.y - 40); } }
        else if (o.n > 0) o.n--;
        break;
      }
      case 'lever': {
        const boss=s.ents.find(e=>e.k==='turnstile'&&e.hp>0);
        if(o.t>0)o.t--;
        const p=s.players.find(q=>near(q,o,24)&&q.prev&B.U);
        if(boss&&p&&!o.t){
          o.t=110;
          const train=s.plats.find(v=>v.k==='rail');
          if(train){train.dir=train.x<boss.x?1:-1;train.wait=0;train.spd=5}
          if(boss.a===2&&ENEMIES.turnstile.attacks![boss.burst][boss.st%ENEMIES.turnstile.attacks![boss.burst].length]==='sweep'){
            s.feats|=1024;boss.t=1;hurtEnemy(s,boss,44,'crush',p.slot,0);emit(s,'get',o.x,o.y-35,{s:'BRAKE JAM'})
          }
        }break
      }
      case 'box':break;
      case 'leak':if(o.t>0)o.t--;else if(s.time%70===0)emit(s,'splash',o.x,o.y-14);break;
      case 'live':{
        o.on=s.props.some(q=>q.k==='target'&&q.hp>0&&Math.abs(q.x-o.x)<170);
        if(o.on&&s.time%105<33)for(const q of s.players)if(near(q,o,24,6))hitPlayer(s,q,'shock');break
      }
      case 'coupler':if(o.hp<=0){
        emit(s,'get',o.x,o.y-44,{s:'ARMOR OFF'});
        const e=s.ents.find(e=>e.k==='baron');if(e){e.t=92;e.a=0;e.vx=0;hurtEnemy(s,e,34,'crush',o.by??-1,0)}
      }break;
      case 'target': {
        const v = o.vy; if (o.hp > 0) { fall(s, o); if (o.ground && v > 5) o.hp = 0; }
        if (o.hp <= 0) { s.done++; if(s.mission===29&&s.done===s.need)s.cutTick=s.tick; if(s.mission===35)s.chP+=64;
          if(s.mission>=41){
            if (s.mission === 46 && s.done === 1) {
              s.route = o.s === 'high' ? 1 : 2;
              drop(s, s.route === 1 ? 'seam' : 'foam', o.x, o.y - 18);
            }
            routeFreight(s, s.route || 2, true);
            emit(s,'whistle',o.x,o.y);break
          }
          const role=MACHINES[s.mission];emit(s,'get',o.x,o.y-30,{s:role?.[1]??'TARGET DOWN'});emit(s,role?.[2]??'clang',o.x,o.y-10); for (let i = 0; i < 4; i++) s.blasts.push({ x: o.x + (rnd(s) - 0.5) * 26, y: o.y - 8 - rnd(s) * 20, r: 40, d: 9, own: 9, t: 2 + i * 8 }); } break;
      }
      case 'load': load(s, o); break;
      case 'tank': tank(s, o); break;
      case 'magnet':
        o.on=(s.timer%300)<150;
        if(s.timer%150===12)for(const q of s.props)if(q.k==='roller'&&Math.abs(q.x-o.x)<260){
          const dir=Math.sign(o.x-q.x)*(o.on?1:-1);
          if(!q.on)hitProp(s,q,50,-1,dir);q.vx=dir*3.5;
          emit(s,'clang',o.x,o.y-32);
        }
        break;
      case 'roller': roller(s, o); break;
      case 'barrel': {
        const v = o.vy; fall(s, o, 0.4);
        if (o.on) { const e = s.ents.find((q) => q.hp > 0 && Math.abs(q.x - o.x) < 14 && Math.abs(q.y - o.y) < 20); if (e || (Math.abs(o.vx) < 0.6 && o.ground)) o.hp = 0; }
        if (o.ground && v > 6) o.hp = 0;
        // Once a shot or impact has destroyed the barrel, fire cannot claim it.
        if (o.hp > 0 && gameplayTick(s) % 40 === 0) {
          const fire = s.fires.find(f => Math.abs(f.x * TS + 8 - o.x) < 14 && Math.abs(f.y * TS + 8 - o.y + 8) < 18);
          if (fire) { o.hp = 0; o.by = fire.by; }
        }
        if (o.hp <= 0) s.blasts.push({ x: o.x, y: o.y - 8, r: 48, d: 13, own: 8, by: o.by ?? -1, t: 7 });
        break;
      }
      case 'gas': {
        if (!o.on) { fall(s, o); break; }
        o.t--; o.vx = clamp(o.vx + (o.vx >= 0 ? 0.16 : -0.16) + (rnd(s) - 0.5) * 0.7, -6, 6); o.vy = clamp(o.vy - 0.12 + (rnd(s) - 0.5) * 0.9, -5, 3);
        if (o.t === 69) { o.vx = rnd(s) < 0.5 ? -2 : 2; o.vy = -2.5; }
        const ox = o.vx; o.x += o.vx; o.y += o.vy;
        if (gameplayTick(s) % 2 === 0) emit(s, 'jet', o.x - ox, o.y - 6);
        if (o.t <= 0 || solidPx(s, o.x, o.y - 6)) { o.hp = 0; s.blasts.push({ x: o.x, y: o.y - 6, r: 44, d: 12, own: 8, by: o.by ?? -1, t: 1 }); }
        break;
      }
      case 'crate': if (o.hp <= 0) { drop(s, o.s || lootFor(s), o.x, o.y - 8); emit(s, 'crate', o.x, o.y - 8); } else fall(s, o); break;
      case 'key': fall(s, o); for (const p of s.players) if (o.hp > 0 && near(p, o, 16)) { o.hp = 0; s.done++; emit(s, 'key', o.x, o.y - 10, { n: o.n }); for (const g of s.props) if (g.k === 'gate' && g.n === o.n) openGate(s, g); } break;
      case 'mechsuit': { const p = s.players.find((q) => near(q, o, 14) && q.mech <= 0 && q.prev & (B.U | B.MELEE)); if (p) { o.hp = 0; p.x = o.x; enterMech(s, p); } fall(s, o); break; }
      case 'dart': if (--o.t <= 0 && s.players.some((p) => p.on && p.alive && Math.abs(p.y - o.y) < 60 && sign(p.x - o.x) === o.n && Math.abs(p.x - o.x) < 230)) { o.t = 100; shoot(s, 'edart', o.x + o.n * 10, o.y - 7, o.n * 5, 0, -1); emit(s, 'eshot', o.x + o.n * 8, o.y - 7, { k: 'edart', d: o.n }); } break;
      case 'boulder': {
        if (!o.on) { if (s.players.some((p) => p.on && p.alive && Math.abs(p.x - o.x) < 100 && p.y > o.y - 60 && p.y - o.y < 170)) { o.on = true; const p = s.players.find((q) => q.on && q.alive)!; o.vx = sign(p.x - o.x) || 1; emit(s, 'creak', o.x, o.y, { n: 20 }); } break; }
        o.vx = approach(o.vx, sign(o.vx) * 2.6, 0.06);
        const d = sign(o.vx); o.t = (o.t + 1) % 1000;
        for (const yy of [6, 20]) damageTile(s, Math.floor((o.x + d * 17) / TS), Math.floor((o.y - yy) / TS), 1, 'crush', -1);
        const vx = o.vx; body(s, o, 28, 28); if (o.vx === 0) { o.vx = vx * 0.96; o.hp -= 0.4; }
        killBox(s, o.x - 13, o.y - 26, o.x + 13, o.y, 'crush');
        if (o.hp <= 0 || o.y > s.H * TS + 40) { o.hp = 0; emit(s, 'brk', o.x, o.y - 12, { m: T.ROCK }); emit(s, 'boom', o.x, o.y - 12, { r: 12 }); }
        break;
      }
      case 'laser': o.on = powered(s,o) && hazardPhase(s, o) < o.n * 0.55; if (o.on) killBox(s, o.x - 3, o.y - o.h, o.x + 3, o.y, 'shock', 3); break;
      case 'ray': o.t--; o.on = o.t < 30; if (o.on) { killBox(s, o.x - o.w / 2, -400, o.x + o.w / 2, s.H * TS, 'shock', 4); if (o.t % 6 === 0) for (let y = Math.floor(o.y / TS) - 12; y < o.y / TS + 10; y++) damageTile(s, Math.floor(o.x / TS), y, 3, 'blast', -1); if (o.t === 29) emit(s, 'rayon', o.x, o.y); } if (o.t <= 0) o.hp = 0; break;
      case 'train': {
        const c = hazardPhase(s, o), span = s.W * TS + o.w * 2;
        const run = span / Math.abs(o.vx);
        o.on = c < run; o.x = o.vx > 0 ? -o.w + c * o.vx : s.W * TS + o.w + c * o.vx;
        if (o.on) killBox(s, o.x - o.w / 2, o.y - o.h, o.x + o.w / 2, o.y - 1, 'crush'); else o.x = -9999;
        if (c === o.n - 70) emit(s, 'horn', s.players.find((p) => p.on)?.x ?? 0, o.y);
        break;
      }
      case 'icicle': if (!o.on) { if (s.players.some((p) => p.on && p.alive && Math.abs(p.x - o.x) < 16 && p.y > o.y && p.y - o.y < 220)) { o.on = true; o.t = 14; emit(s, 'crack', o.x, o.y); } } else if (--o.t <= 0) { o.vy = Math.min(o.vy + 0.3, 7); o.y += o.vy; killBox(s, o.x - 4, o.y - 14, o.x + 4, o.y, 'crush', 6); if (solidPx(s, o.x, o.y)) { o.hp = 0; damageTile(s, Math.floor(o.x / TS), Math.floor(o.y / TS), 1, 'crush', -1); emit(s, 'brk', o.x, o.y - 6, { m: T.ICE }); } } if (o.y > s.H * TS) o.hp = 0; break;
      case 'vent': {
        o.on = hazardPhase(s, o) < o.n * 0.45;
        if (o.on) { for (const p of s.players) if (p.on && p.alive && Math.abs(p.x - o.x) < 14 && p.y <= o.y + 2 && p.y > o.y - o.h) { p.vy = Math.max(-6.4, p.vy - 1.1); p.air = 0; } if (gameplayTick(s) % 4 === 0) emit(s, 'gust', o.x, o.y - 4, { h: o.h }); }
        break;
      }
      case 'cart': cart(s, o); break;
      case 'dome': if (--o.t <= 0) o.hp = 0; break;
      case 'ship': {
        const all = s.players.filter((p) => p.on && (p.alive || p.lives > 0));
        for (const p of s.players) if (near(p, o, 26, 44)) { p.out = true; p.inv = 999; emit(s, 'board', p.x, p.y - 8, { slot: p.slot }); }
        if (all.some((p) => p.out)) s.outT++;
        break;
      }
      case 'portal': case 'stand': case 'perk': case 'hat': hubProp(s, o); break;
    }
    if (o.hp <= 0) seen.add(o);
  }
  s.props = s.props.filter((o) => o.hp > 0 || (!seen.has(o) && SHOOTABLE.has(o.k)));
}

/** A charged spire falls away from whoever planted the charge and hits like the tower it is. */
function topple(s: State, o: Prop): void {
  const d = o.s === 'L' ? -1 : 1;
  for (let i = 1; i < 5; i++) s.blasts.push({ x: o.x + d * i * 22, y: o.y - 8, r: 32, d: 8, own: 9, t: i * 2 });
  emit(s, 'crash', o.x + d * 50, o.y - 8, { n: 70, v: 6 }); scare(s, o.x, o.y, 320, 160); freeze(s, 5);
}
/** A crate on a rope. t is the rope length, h the crate. Falls through weak floors. */
function load(s: State, o: Prop): void {
  if (!o.on) { if (!o.ground && o.t > 0 && !solidPx(s, o.x, o.y - o.h - o.t - 4)) { o.on = true; emit(s, 'snap', o.x, o.y - o.h - 6); } return; }
  o.vy = Math.min(o.vy + 0.34 * s.mods.grav, 8.5); o.y += o.vy;
  if (o.vy > 1.5) killBox(s, o.x - o.w / 2, o.y - o.h, o.x + o.w / 2, o.y + 3, 'crush', 14, o.n,o.crewTnt);
  if (o.vy > 1.5) for (const e of s.ents) { const d = ENEMIES[e.k]; if (d.boss && e.hurt <= 0 && Math.abs(e.x - o.x) < (d.w + o.w) / 2 && o.y > e.y - d.h && o.y - o.h < e.y) { hurtEnemy(s, e, 22, 'crush', o.n >= 0 && o.n < 4 ? o.n : -1, 0); o.vy = Math.min(o.vy, 2); o.hp = 0; emit(s, 'crash', o.x, o.y - 10, { n: 18, v: 4 }); freeze(s, 4); return; } }
  for (const q of s.props) if (q !== o && q.hp > 0 && Math.abs(q.x - o.x) < (q.w + o.w) / 2 && q.y > o.y - o.h && q.y - q.h < o.y) hitProp(s, q, 20, o.n, 1, o.by ?? -1);
  const ty = Math.floor((o.y + 1) / TS), a = Math.floor((o.x - o.w / 2 + 2) / TS), b = Math.floor((o.x + o.w / 2 - 2) / TS);
  let hard = false, hit = false;
  for (let x = a; x <= b; x++) if (solidPx(s, x * TS + 8, ty * TS + 2)) { hit = true; if (!damageTile(s, x, ty, 5, 'crush', o.by ?? -1)) hard = true; }
  if (hit) { emit(s, 'land', o.x, o.y, { n: 24, v: o.vy }); o.vy *= hard ? 0 : 0.7; }
  if (hard || (hit && o.vy < 2.6)) {
    o.hp = 0; emit(s, 'crash', o.x, o.y - 10, { n: 18, v: 4 }); scare(s, o.x, o.y, 150, 110); freeze(s, 3);
    if (o.s === 'tnt') s.blasts.push({ x: o.x, y: o.y - 10, r: 62, d: 15, own: 8, by: o.by ?? -1, t: 2, crewTnt:!!o.crewTnt });
    else s.blasts.push({ x: o.x, y: o.y - 6, r: 30, d: 7, own: 9, t: 1 });
  }
  if (o.y > s.H * TS + 60) o.hp = 0;
}
/** Fuel tank: burns for a moment, then takes the room with it. */
function tank(s: State, o: Prop): void {
  const v = o.vy; body(s, o, Math.min(o.w, 26), 26);
  if (!o.on) { if (v > 6 && o.ground) hitProp(s, o, 99, 8); else if (gameplayTick(s) % 40 === 0) for (const f of s.fires) if (Math.abs(f.x * TS + 8 - o.x) < 24 && Math.abs(f.y * TS + 8 - o.y + 12) < 26) { hitProp(s, o, 99, 8, 1, f.by); break; } if (o.y > s.H * TS + 60) o.hp = 0; return; }
  if (gameplayTick(s) % 3 === 0) emit(s, 'jet', o.x + (s.job?.mode === 'weekly' ? (gameplayTick(s) * 7 + o.id) % 20 - 10 : (rnd(s) - 0.5) * 20), o.y - 24);
  if (--o.t > 0) return;
  o.hp = 0; scare(s, o.x, o.y, 230, 150);
  s.blasts.push({ x: o.x, y: o.y - 12, r: 72, d: 17, own: 8, by: o.by ?? -1, t: 1 });
  for (let i = 0; i < 3; i++) s.blasts.push({ x: o.x + (rnd(s) - 0.5) * 90, y: o.y - 10 - rnd(s) * 50, r: 30, d: 6, own: 9, t: 7 + i * 6 });
  for (let i = -3; i <= 3; i++) ignite(s, Math.floor(o.x / TS) + i, Math.floor((o.y - 4) / TS), o.by);
}
/** A bundle of pipes. Once loose it flattens enemies, never the crew. */
function roller(s: State, o: Prop): void {
  if (!o.on) { fall(s, o); return; }
  if (o.t === 260) { const drop = (f: number) => { let n = 0; while (n < 5 && !solidPx(s, o.x + f * 34, o.y + 3 + n * TS)) n++; return n; }, l = drop(-1), r = drop(1); if (l !== r) o.vx = r > l ? 1.2 : -1.2; } // Downhill, if there is one.
  const d = sign(o.vx) || 1; o.vx = approach(o.vx, d * 3.3, 0.09);
  const vx = o.vx, v = o.vy; body(s, o, 22, 20);
  for (const e of s.ents) { const f = ENEMIES[e.k]; if (e.hp > 0 && Math.abs(e.x - o.x) < f.w / 2 + 11 && e.y > o.y - 22 && e.y - f.h < o.y && e.hurt <= 0) { hurtEnemy(s, e, f.boss ? 4 : 9, 'crush', o.n >= 0 && o.n < 4 ? o.n : -1, d); emit(s, 'smack', e.x, e.y - 8); } }
  if (o.vx === 0) { for (const y of [4, 16]) damageTile(s, Math.floor((o.x + d * 14) / TS), Math.floor((o.y - y) / TS), 4, 'crush', -1); o.vx = vx * 0.7; o.t -= 40; emit(s, 'clang', o.x, o.y - 8); }
  if (o.ground && v > 5) emit(s, 'land', o.x, o.y, { n: 12, v });
  if (--o.t <= 0 || o.y > s.H * TS + 60) { o.hp = 0; for (let i = 0; i < 4; i++) emit(s, 'brk', o.x + i * 5 - 8, o.y - 8, { m: T.STEEL }); }
}

export function openGate(s: State, g: Prop): void {
  g.hp = 0;
  const x = Math.floor(g.x / TS), y = Math.floor(g.y / TS);
  for (let j = 1; j <= g.h / TS; j++) for (let i = 0; i < g.w / TS; i++) { const n = (y - j) * s.W + x + i; if (s.t[n] === T.DOOR) { s.t[n] = 0; wake(s, x + i, y - j); } }
  emit(s, 'gate', g.x, g.y - g.h / 2);
}
function body(s: State, o: Prop, w: number, h: number): number { o.vy = Math.min(o.vy + 0.29 * s.mods.grav, 7); return moveBody(s, o, w, h); }
function fall(s: State, o: Prop, fr = 1): void { if (o.vx) o.vx = approach(o.vx, 0, o.ground ? fr * 0.2 : 0.01); body(s, o, Math.min(o.w, 14), Math.min(o.h, 14)); if (o.y > s.H * TS + 60 && !['cap', 'spire', 'key', 'cp'].includes(o.k)) o.hp = 0; else if (o.y > s.H * TS + 60) { o.y = s.cpy; o.x = s.cpx; o.vy = 0; } }

function cart(s: State, o: Prop): void {
  const p = s.players.find((q) => q.on && q.alive && Math.abs(q.x - o.x) < 130 && Math.abs(q.y - o.y) < 90);
  // Temps and porters get bowled over. Everybody else stops the cart.
  if (o.vx > 0.4) for (const e of s.ents) if (ENEMIES[e.k].fear === 1 && e.k !== 'medic' && e.hp > 0 && !e.held && e.toss <= 0 && e.x > o.x - 6 && e.x - o.x < 24 && Math.abs(e.y - o.y) < 24) { e.toss = 60; e.by = p?.slot ?? -1; e.vx = 3.4; e.vy = -3.6; e.ground = false; emit(s, 'smack', e.x, e.y - 8); }
  const foe = s.ents.some((e) => e.hp > 0 && e.toss <= 0 && !(ENEMIES[e.k].fear === 1 && e.k !== 'medic') && Math.abs(e.x - o.x) < 34 && Math.abs(e.y - o.y) < 24);
  o.vx = approach(o.vx, p && !foe ? 0.85 : 0, 0.05);
  o.on = !!p && !foe;
  const v = o.vx, x0 = o.x;
  if (o.ground) { o.t = Math.max(0, o.t); if (tileAt(s, Math.floor(o.x / TS), Math.floor((o.y + 2) / TS)) !== T.AIR && gameplayTick(s) % 30 === 0) { s.cpx = o.x - 20; s.cpy = o.y; } }
  body(s, o, 26, 15);
  if (o.on && v > 0 && Math.abs(o.x - x0) < 0.01 && o.ground) {
    // Climb one tile, or grind through soft tiles.
    const y = Math.floor((o.y - 2) / TS), x = Math.floor((o.x + 16) / TS);
    if (!solidPx(s, o.x + 16, o.y - TS - 2) && !solidPx(s, o.x, o.y - TS - 12)) { o.y -= TS + 0.01; o.x += 1.2; o.vx = 0.6; } else if (gameplayTick(s) % 14 === 0) for (let q = Math.floor((o.x - 14) / TS); q <= x; q++) for (let r = 0; r < 3; r++) damageTile(s, q, y - r, 2, 'crush', -1); // Also grinds debris that landed on it.
  }
  if (o.y > s.H * TS + 20) { o.x = s.cpx; o.y = s.cpy - 4; o.vy = 0; }
  if (o.x >= o.n && !s.goalDone) { s.done = s.need; emit(s, 'planted', o.x, o.y - 10); }
}

export function voteDestination(s: State, destination: number, x: number, y: number): void {
  if (destination === s.vote) return;
  s.vote = destination;
  s.voteT = 1;
  emit(s, 'vote', x, y, { n: destination });
}

function hubProp(s: State, o: Prop): void {
  for (const p of s.players) {
    if (!near(p, o, 15) || !(p.prev & B.U) || p.work > 0) { continue; }
    p.work = 18;
    if (o.k === 'portal') { if (o.n <= unlockedTo(s.cleared) || s.cleared.includes(o.n)) { voteDestination(s, o.n, o.x, o.y); } else emit(s, 'nope', o.x, o.y - 30); }
    else if (o.k === 'stand') { if (heroesFor(s.cleared).includes(o.s)) { p.start = o.s; setHero(p, o.s); emit(s, 'swap', p.x, p.y - 8, { slot: p.slot, h: o.s }); } else emit(s, 'nope', o.x, o.y - 30); }
    else if (o.k === 'perk') { const l = perksFor(s.cleared); p.perk = l[(l.indexOf(p.perk) + 1) % l.length]; emit(s, 'get', o.x, o.y - 34, { s: p.perk }); }
    else if (o.k === 'hat') { const l = hatsFor(s.cleared); p.hat = l[(l.indexOf(p.hat) + 1) % l.length]; emit(s, 'get', o.x, o.y - 34, { s: 'HAT' }); }
  }
}

export function stepPicks(s: State): void {
  for (const q of s.picks) {
    q.t++;
    q.vy = Math.min(q.vy + 0.2, 5);
    if (!solidPx(s, q.x, q.y + q.vy)) q.y += q.vy; else { q.vy = 0; q.y = Math.floor((q.y + 8) / TS) * TS - 0.01; if (solidPx(s, q.x, q.y - 4)) q.y -= 1; }
    if (q.t < 12) continue;
    for (const p of s.players) if (q.t > 0 && p.on && p.alive && Math.abs(p.x - q.x) < 14 && Math.abs(p.y - 7 - q.y + 6) < 18) { grant(s, p, q.k); q.t = -1; }
  }
  s.picks = s.picks.filter((q) => q.t >= 0 && q.t < 1500 && q.y < s.H * TS + 40);
}

export function grant(s: State, p: Player, k: string): void {
  emit(s, 'get', p.x, p.y - 22, { s: k });
  if (k !== 'mech' && WEAPONS[k]) { if (p.mech <= 0) { p.gun = k; p.ammo = (WEAPONS[k].ammo ?? 50) * (p.perk === 'loot' ? 2 : 1); } return; }
  if (k === 'shield') { p.shield = true; p.shieldT = 0; }
  else if (k === 'ammo') p.spec = maxSpec(p) + 1;
  else if (k === 'life' && s.rules.diff !== 2) p.lives = Math.min(9, p.lives + 1);
  else if (k === 'overtime') p.over = 480;
  else if (k === 'jetpack') p.jet = 420;
  else if (k === 'slowmo') s.slow = Math.max(s.slow, 360);
  else if (k === 'mech') enterMech(s, p);
}
export { explode, killPlayer, MATS };
