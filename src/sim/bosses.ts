import { gameplayTick } from './state.ts';
// Boss behaviour: a movement mode plus a cycle of attacks per phase.
import { TS, approach, clamp, icos, isin, rnd, sign } from './math.ts';
import { emit, type Enemy, type Player, type State } from './state.ts';
import { HIT, damageTile, moveBody, solidPx } from './world.ts';
import { aim, radial, shoot } from './combat.ts';
import { spawnEnemy } from './enemies.ts';
import type { EnemyDef } from '../content/enemies.ts';

const ADDS: Record<string, string[]> = {
  harbor:['rigger','scrapper'], dread:['skimmer','diver'],
  crusher: ['guard', 'hound'], rainmaker: ['jet'], auditor: ['burrow'], frostbite: ['skier'], mother: ['mite', 'crawler', 'mite'], slate: ['enforcer', 'consultant'], monolith: ['drone', 'exo'], hrone: ['shield'], hrtwo: ['drone'],
};
const TIME: Record<string, number> = { sweep:100,steam:80,volley: 60, rockets: 80, lob: 60, charge: 80, stomp: 90, adds: 30, laser: 130, bombs: 120, spiral: 110, burrow: 260, snow: 80, acid: 80 };
const REACH = 190;

export const bossPhase = (e: Enemy, d: EnemyDef): number => { const n = d.attacks!.length; return clamp(Math.floor((1 - e.hp / e.max) * n), 0, n - 1); };

function chew(s: State, e: Enemy, d: EnemyDef): void {
  const x0 = Math.floor((e.x - d.w / 2 - 2) / TS), x1 = Math.floor((e.x + d.w / 2 + 2) / TS), y0 = Math.floor((e.y - d.h) / TS), y1 = Math.floor((e.y - 3) / TS);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) damageTile(s, x, y, 9, 'crush', -1);
}

/** Fields: st attack index, a mode (0 rest, 1 tell, 2 act), t mode timer, b home y, src home x, burst last phase. */
export function stepBoss(s: State, e: Enemy, d: EnemyDef, p: Player): void {
  const ph = bossPhase(e, d), list = d.attacks![ph], act = list[e.st % list.length];
  if (e.burst !== ph) { e.burst = ph; e.st = 0; e.a = 0; e.t = 50; e.vx = 0; emit(s, 'phase', e.x, e.y - d.h / 2, { k: e.k, n: ph }); return; }
  const dx = p.x - e.x, dir = sign(dx) || 1, ground = d.move === 'ground', fast = 1 + ph * 0.25;
  // Keep the opening check at tick 220, then give the Auditor twice the gap between escorts.
  const escortInterval = s.mission === 16 || s.mission===48 ? 520 : 260;
  if (s.job?.mode === 'plus' && s.timer % escortInterval === 220 && s.ents.length < 18) {
    const guard = spawnEnemy(s, 'skimmer', e.x, e.y - d.h, dir);
    guard.al = 90;
    emit(s, 'tele', guard.x, guard.y);
  }
  e.t--;
  if (e.a !== 2 || !(act === 'charge' || act === 'burrow')) e.face = dir;
  // Movement between attacks.
  if (ground) {
    if (e.a === 0) e.vx = approach(e.vx, Math.abs(dx) > 70 ? dir * d.spd * fast : 0, 0.05); else if (act !== 'charge' && e.ground) e.vx = approach(e.vx, 0, 0.1);
    e.vy = Math.min(e.vy + 0.29 * s.mods.grav, 7);
    const reach=e.k==='baron'?156:REACH;
    if (e.x + e.vx < e.src - reach || e.x + e.vx > e.src + reach){
      e.vx=0;if(e.k==='baron'&&act==='charge'&&e.a===2)e.t=0
    }
    if (gameplayTick(s) % 6 === 0 && (e.vx || e.vy > 1)) chew(s, e, d);
    const fall = e.vy, hit = moveBody(s, e, d.w, d.h);
    if (hit & HIT.DOWN && fall > 4) { emit(s, 'quake', e.x, e.y); for (const f of [-1, 1]) for (let i = 0; i < 1 + ph; i++) shoot(s, 'ewave', e.x + f * d.w * 0.4, e.y - 6, f * (3.6 + i), 0, -1); }
    if (hit & (HIT.L | HIT.R) && e.a === 2 && act === 'charge') { emit(s, 'quake', e.x, e.y); e.t = Math.min(e.t, 1); }
    if (e.y > s.H * TS + 60) { e.y = e.b; e.x = e.src; e.vy = 0; }
  } else if (d.move === 'fly' || d.move === 'hover') {
    const sway = isin(gameplayTick(s) * (d.move === 'fly' ? 5 : 3)), tx = act === 'bombs' && e.a === 2 ? e.src + isin((TIME.bombs - e.t) * 9) * 170 : clamp(p.x - dir * 90, e.src - REACH, e.src + REACH);
    e.x += clamp((tx - e.x) * 0.03, -d.spd * 2.2, d.spd * 2.2); // Swoops to the hero's height between bombing runs, so horizontal fire can reach it.
    const low = act === 'bombs' || (act === 'laser' && e.a === 2) ? e.b : clamp(p.y - 2, e.b, e.b + 292);
    e.y = approach(e.y, low + sway * 14, 1.3);
  } else if (d.move === 'burrow' && !(act === 'burrow' && e.a === 2)) { e.y = approach(e.y, e.b, 3); }

  if (e.a === 0) { if (e.t <= 0) { e.a = 1; e.t = act === 'charge' ? 46 : 30; emit(s, 'btell', e.x, e.y - d.h, { act }); } return; }
  if (e.a === 1) { if (e.t <= 0) { e.a = 2; e.t = TIME[act]; } return; }
  const c = TIME[act] - e.t, x = e.x + e.face * d.w * 0.4, y = e.y - d.h * 0.55;
  const target = (o = 0) => aim(s, 'ebullet', x, y, p.x, p.y - 8 + o);
  switch (act) {
    case 'sweep':
      if(c%32===1){const lane=8+Math.floor(c/32)*20;
        for(const f of [-1,1])shoot(s,'ebullet',e.x,e.y-lane,f*3.5,0,-1);
        emit(s,'eshot',e.x,e.y-lane,{k:'ebullet',d:e.face})} break;
    case 'steam':
      if(c%20===1)for(const f of [-1,1])shoot(s,'egrenade',e.x,e.y-37,f*(1+c/30),-3,-1);break;
    case 'volley': if (c % Math.round(18 / fast) === 0) { target(-40); target(); target(40); emit(s, 'eshot', x, y, { k: 'ebullet', d: e.face }); } break;
    case 'rockets': if (c % 16 === 0) { shoot(s, 'ehoming', e.x + (rnd(s) - 0.5) * d.w, e.y - d.h, (rnd(s) - 0.5) * 3, -2.6, -1); emit(s, 'eshot', x, y, { k: 'erocket', d: e.face }); } break;
    case 'lob': if (c % 14 === 0) { aim(s, 'egrenade', x, y, p.x + (rnd(s) - 0.5) * 90, p.y - 10); emit(s, 'eshot', x, y, { k: 'egrenade', d: e.face }); } break;
    case 'snow': if (c % 16 === 0) { aim(s, 'esnow', x, y, p.x + (rnd(s) - 0.5) * 80, p.y - 10); emit(s, 'eshot', x, y, { k: 'esnow', d: e.face }); } break;
    case 'acid': if (c % 7 === 0) { shoot(s, 'espit', e.x + (rnd(s) - 0.5) * 40, e.y - d.h, (rnd(s) - 0.5) * 7, -4 - rnd(s) * 2.4, -1); emit(s, 'eshot', e.x, e.y - d.h, { k: 'espit', d: e.face }); } break;
    case 'charge': if (e.ground) e.vx = e.face * 3.7 * fast; if (c % 5 === 0) chew(s, e, d); break;
    case 'stomp': if (ground) { if (c === 1) { e.vy = -7.4; e.vx = clamp(dx / 46, -3.2, 3.2); } } else if (c === 1) for (const f of [-1, 1]) for (let i = 0; i < 3; i++) shoot(s, 'ewave', e.x, (p.ground ? p.y : s.cpy) - 6, f * (2.4 + i), 0, -1); break;
    case 'adds': if (c === 1 && s.ents.length < 9) for (const [i, k] of (ADDS[e.k] ?? ['guard']).entries()) { const n = spawnEnemy(s, k, clamp(e.x + (i % 2 ? -1 : 1) * (d.w / 2 + 20 + i * 14), 40, s.W * TS - 40), e.y - 20, e.face); n.al = 20; n.vy = -3; emit(s, 'tele', n.x, n.y - 9); } break;
    case 'laser': if (c % 34 === 1 && c < 110) s.props.push({ id: s.nid++, k: 'ray', x: clamp(p.x + p.vx * 14, 24, s.W * TS - 24), y: e.b, vx: 0, vy: 0, ground: false, plat: 0, t: 66, hp: 1, n: 0, w: 18, h: 900, s: '', on: false }); break;
    case 'bombs': if (c % Math.round(15 / fast) === 0) { shoot(s, 'ebomb', e.x, e.y + 2, 0, 1, -1); emit(s, 'drop', e.x, e.y); } break;
    case 'spiral': if (c % 11 === 0) { radial(s, e.k === 'mother' ? 'espit' : 'epaper', e.x, y, 7 + ph * 2, c * 9 * (e.st % 2 ? 1 : -1)); emit(s, 'eshot', e.x, y, { k: 'epaper', d: e.face }); } break;
    case 'burrow': {
      const deep = e.b + 90;
      if (c < 50) e.y = approach(e.y, deep, 4);
      else if (c < 110) { e.x += clamp(dx * 0.08, -4.5, 4.5); e.x = clamp(e.x, e.src - REACH, e.src + REACH); e.y = deep; if (c % 9 === 0) emit(s, 'dig', e.x, e.b); }
      else if (c < 135) { if (c % 5 === 0) emit(s, 'dig', e.x, e.b); if (c === 134) { e.vy = -8.6; emit(s, 'burst', e.x, e.b); } }
      else { e.y += e.vy; e.vy += 0.21; e.x += clamp(dx * 0.01, -0.9, 0.9); if (c % 4 === 0) chew(s, e, d); if (e.vy > 0 && e.y > deep) { e.t = 0; e.vy = 0; } }
      break;
    }
  }
  if (e.t <= 0) { e.a = 0; e.t = Math.round((70 - ph * 18) * (s.rules.diff === 2 ? 0.7 : 1)); e.st++; if (!ground) e.vx = 0; }
  void solidPx; void icos;
}
