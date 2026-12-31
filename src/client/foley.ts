// Sample layers reinforce the live synth. Rates above 1 shorten a sound and raise its pitch.
import type { Ev } from '../sim/state.ts';
import type { Clip } from './clips.ts';
import { material } from './soundscape.ts';

type Layer = [clip: Clip, gain: number, rate?: number, delay?: number];
export interface Effect { synth: number; layers: Layer[] }
function mix(synth: number, ...layers: Layer[]): Effect { return { synth, layers }; }

// Layer loops at different speeds so the same details rarely coincide twice.
export const beds: Record<string, Layer[]> = {
  jungle: [['jungle', 0.36], ['wind', 0.09, 0.83]],
  dock:[['wind',.34,.82],['factory',.2,.66],['city',.09,.82]],
  city: [['city', 0.35], ['factory', 0.13, 1.12]],
  desert: [['wind', 0.36, 0.72], ['city', 0.07, 0.64]],
  ice: [['wind', 0.36, 1.14]],
  bio: [['bio', 0.32], ['wind', 0.14, 0.61]],
  hq: [['factory', 0.32], ['city', 0.09, 0.73]],
  hub: [['jungle', 0.19, 0.87], ['factory', 0.15, 0.94]],
};

const guns: Record<string, Effect> = {
  seam:mix(.67,['steel',.52,1.5]),foam:mix(.54,['swing',.39,.81]),flare:mix(.48,['rack',.46,1.4]),
  coil:mix(.5,['steel',.23,1.73],['rivet',.23,1.86,.022]),
  grout:mix(.49,['slam',.42,.9],['grit',.34,1.14,.016]),
  bow:mix(.62,['swish',.37,1.62],['snap',.31,1.57,.02]),
  spray:mix(.25,['swing',.18,1.83],['swish',.13,1.22,.014]),
  rifle: mix(0.25, ['rivet', 0.62, 0.9], ['crack', 0.35, 0.8, 0.006]),
  nail: mix(0.15, ['rivet', 0.36, 1.3], ['click', 0.16, 1.6, 0.012]),
  zap: mix(0.8, ['rivet', 0.28, 1.75]),
  shotgun: mix(0.34, ['shotgun', 0.9, 0.84], ['rack', 0.36, 1.34, 0.13]),
  thump: mix(0.52, ['cannon', 0.56, 1.55], ['click', 0.23, 0.9, 0.11]),
  harpoon: mix(0.5, ['rack', 0.46, 1.33], ['swish', 0.33, 1.3]),
  saw: mix(0.68, ['steel', 0.28, 1.85], ['swish', 0.21, 1.52]),
  pistol: mix(0.27, ['crack', 0.61, 1.18], ['click', 0.19, 1.52, 0.06]),
  hammer: mix(0.5, ['slam', 0.77, 0.87], ['steel', 0.29, 0.76]),
  rail: mix(0.6, ['shotgun', 0.67, 1.34], ['steel', 0.3, 1.65, 0.028]),
  beam: mix(0.65, ['rivet', 0.11, 2.1]),
  smg: mix(0.18, ['crack', 0.32, 1.52], ['rivet', 0.22, 1.04, 0.012]),
  flame: mix(1, ['swing', 0.22, 1.25]),
  rocket: mix(0.55, ['charge', 0.55, 1.25], ['swish', 0.29, 0.74]),
  frost: mix(0.8, ['shards', 0.12, 1.75]),
  well: mix(0.7, ['cannon', 0.45, 0.69]),
  acid: mix(0.85, ['slide', 0.28, 1.18]),
  chain: mix(0.22, ['crack', 0.37, 1.22], ['click', 0.19, 1.14]),
  mech: mix(0.6, ['cannon', 0.67, 0.93], ['steel', 0.21, 0.75]),
  buzz: mix(0.6, ['steel', 0.42, 1.17], ['swing', 0.32, 1.65]),
  laser: mix(0.78, ['rivet', 0.13, 1.6]),
};

const breaks = {
  wood: mix(0.2, ['timber', 0.41, 1.2]), glass: mix(0, ['glass', 0.43, 1.08]),
  ice: mix(0.15, ['snap', 0.31], ['shards', 0.27, 0.78, 0.022]),
  metal: mix(0.18, ['steel', 0.42]), stone: mix(0.16, ['stone', 0.38, 1.33]),
  earth: mix(0.27, ['grit', 0.51, 0.82]), soft: mix(0.24, ['punch', 0.28, 1.19]),
};
const impacts: Record<string, Effect> = {
  smack: mix(0.35, ['punch', 0.69]), whack: mix(0.29, ['slam', 0.73, 1.15]),
  snap: mix(0.3, ['snap', 0.64]), crash: mix(0.42, ['collapse', 0.82], ['stone', 0.32, 0.76, 0.17]),
  creak: mix(0.52, ['timber', 0.46, 0.7]), land: mix(0.4, ['stone', 0.64, 0.92]),
  clang: mix(0.16, ['steel', 0.39, 1.16]), shatter: mix(0.22, ['glass', 0.55]),
  crate: mix(0.2, ['timber', 0.42, 1.55]), crack: mix(0.17, ['snap', 0.51, 1.23]),
  quake: mix(0.52, ['collapse', 0.63, 0.8]), bossdie: mix(0.37, ['blast', 0.94, 0.86]),
  eshot: mix(0.35, ['crack', 0.23, 1.56]), grab: mix(0.39, ['bootB', 0.32, 1.21]),
  throw: mix(0.51, ['swish', 0.44, 1.45]), swing: mix(0.6, ['swing', 0.78, 1.62]),
  dash: mix(0.42, ['swish', 0.51, 1.42]), djump: mix(0.67, ['swish', 0.34, 1.48]),
  jump: mix(0.55, ['bootA', 0.23, 1.26]), wjump: mix(0.55, ['bootB', 0.25, 1.2]),
  step: mix(0.4, ['slam', 0.25, 0.77]), climb: mix(0.33, ['grit', 0.31, 1.5]),
  fall: mix(0, ['punch', 0.42, 0.9]), drop: mix(0, ['click', 0.37, 0.81]),
  gate: mix(0.49, ['rack', 0.57, 0.7]), grap: mix(0.63, ['rack', 0.3, 1.44]),
  empty: mix(0.31, ['click', 0.38]), ui: mix(0.5, ['click', 0.19, 1.68]),
  uiback: mix(0.5, ['click', 0.16, 1.26]), planted: mix(0.88, ['rack', 0.34]),
  mech: mix(0.74, ['rack', 0.51, 0.8]), get: mix(0.74, ['click', 0.24, 1.2]),
};
const boots: Record<ReturnType<typeof material>, Layer> = {
  metal: ['steel', 0.12, 1.55], wood: ['timber', 0.11, 1.57], earth: ['grit', 0.24, 1.15],
  soft: ['punch', 0.1, 1.32], ice: ['slide', 0.23, 1.16], glass: ['click', 0.08, 1.71], stone: ['grit', 0.16, 1.43],
};

export function effects(e: Ev): Effect | undefined {
  switch (e.e) {
    case 'shot': return guns[String(e.weapon)] ?? guns[String(e.k)];
    case 'special':
      if (e.k === 'rockets') return guns.rocket;
      if (e.k === 'brace') return mix(0.2, ['timber', 0.42], ['rivet', 0.48, 1.3]);
      if (e.k === 'bore') return guns.hammer;
      return mix(0.4, ['swish', 0.36, 1.55], ['snap', 0.34, 1.42]);
    case 'brk': return breaks[material(e.m)];
    case 'chip': return material(e.m) === 'metal' ? mix(0.21, ['steel', 0.14, 1.78]) : mix(0.47, ['grit', 0.24, 1.41]);
    case 'boom':
      if (Number(e.r) >= 46) return mix(0.39, ['blast', 0.87]);
      if (Number(e.r) >= 30) return mix(0.36, ['cannon', 0.82, 1.12]);
      return mix(0.22, ['charge', 0.66, 1.24]);
    case 'foot': return mix(0, [e.alt ? 'bootB' : 'bootA', 0.16, 1.22], boots[material(e.m)]);
    case 'thud': return mix(0.55, ['bootB', 0.36, 0.84], boots[material(e.m)]);
    case 'whack':
      if (e.h === 'mags' || e.h === 'hook') return mix(0.3, ['punch', 0.64], ['steel', 0.3, 1.3]);
      if (e.h === 'jill' || e.h === 'unit' || e.h === 'ton') return mix(0.41, ['slam', 0.82, 0.84]);
      break;
    case 'eshot':
      if (e.k === 'erocket' || e.k === 'egrenade') return mix(0.55, ['charge', 0.4, 1.19]);
      if (e.k === 'esniper') return mix(0.5, ['shotgun', 0.45, 1.5]);
      break;
  }
  return impacts[e.e];
}
