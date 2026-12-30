// Build one mix per simulation step. Only the presentation layer sees these decisions.
import type { Ev, State } from '../sim/state.ts';
import { T } from '../sim/tiles.ts';

export interface Ear { x: number; y: number; pan: number }
export interface Cue { ev: Ev; id: string; gain: number; pan: number; priority: number; gap: number }

export function listeners(s: State, slots: number[], views: number[], cx: number, cy: number): Ear[] {
  const split = views.length > 0;
  const ears: Ear[] = [];
  for (const [i, slot] of (split ? views : slots).entries()) {
    const p = s.players[slot];
    if (p?.on && p.alive && !p.bot && !p.out) ears.push({ x: p.x, y: p.y - 10, pan: split ? (i % 2 ? 0.42 : -0.42) : 0 });
  }
  return ears.length ? ears : [{ x: cx, y: cy, pan: 0 }];
}

export function material(m: unknown) {
  switch (m) {
    case T.WOOD: case T.CRATE: case T.LADDER: case T.PLANK: return 'wood';
    case T.GLASS: return 'glass';
    case T.ICE: return 'ice';
    case T.STEEL: case T.DOOR: case T.GRATE: case T.CONVL: case T.CONVR: case T.SPIKE: return 'metal';
    case T.SAND: case T.DIRT: return 'earth';
    case T.FLESH: return 'soft';
    default: return 'stone';
  }
}

const centered = new Set(['won', 'lost', 'goal', 'cutline', 'bossin', 'phase', 'vote', 'join', 'left', 'horn', 'ship', 'wave', 'bossdie']);
const important = new Set(['pdie', 'cp', 'rescue', 'planted', 'key', 'btell', 'beep', 'laze', 'rayon', 'shieldpop', 'guardbreak', 'whistle']);
const foreground = new Set(['shot', 'whack', 'throw', 'boom', 'crash', 'tell', 'jump', 'djump', 'special', 'swap', 'get', 'parry']);
const detail = new Set(['brk', 'chip', 'spark', 'singe', 'step', 'foot', 'gust', 'jet', 'climb']);
const gaps: Record<string, number> = { brk: 0.085, chip: 0.09, boom: 0.055, crash: 0.18, creak: 0.21, land: 0.1, foot: 0.115,
  spark: 0.09, jet: 0.09, gust: 0.15, singe: 0.18, panic: 0.2, eshot: 0.05, tell: 0.08, ric: 0.09, hit: 0.05 };

export function selectCues(events: Ev[], ears: Ear[]): Cue[] {
  const chosen = new Map<string, Cue>();
  for (const ev of events) {
    const k = ev.e, global = centered.has(k);
    if (k === 'load' || k === 'cut' || k === 'unlock') continue;
    const heroBlast = k === 'boom' && Number(ev.own) >= 0 && Number(ev.own) < 4;
    const priority = global || important.has(k) ? 3 : foreground.has(k) ? 2 : detail.has(k) ? 0 : 1;
    let gain = 1, pan = 0;
    if (!global) {
      let nearest = Infinity;
      for (const ear of ears) {
        const dx = ev.x - ear.x, dy = (ev.y - ear.y) * 1.25;
        const d2 = dx * dx + dy * dy;
        if (d2 >= nearest) continue;
        nearest = d2;
        pan = ear.pan + Math.max(-0.78, Math.min(0.78, dx / 355)) * (ear.pan ? 0.52 : 1);
      }
      const floor = heroBlast ? 0.55 : priority === 3 ? 0.46 : 0;
      gain = Math.max(floor, 1 - Math.sqrt(nearest) / (priority === 0 ? 360 : 550));
      if (gain < 0.045) continue;
    }
    if (k === 'boom') gain *= Math.min(1.1, 0.65 + Number(ev.r ?? 36) / 110);
    if (k === 'crash' || k === 'land') gain *= Math.min(1, 0.36 + Number(ev.n ?? 20) / 80);
    // Don't let a far chip mask a nearby break or a teammate consume another player's cooldown.
    const id = k === 'btell' ? 'btell:'+String(ev.act) : k === 'brk' ? k + material(ev.m) : ev.slot != null ? k + ':' + ev.slot : k;
    const old = chosen.get(id);
    if (!old || old.gain < gain) chosen.set(id, { ev, id, gain, pan, priority, gap: gaps[k] ?? 0.028 });
  }
  return [...chosen.values()].sort((a, b) => b.priority - a.priority || b.gain - a.gain).slice(0, 12);
}
