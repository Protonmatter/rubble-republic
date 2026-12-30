import type { Opts } from './ui.ts';
import type { State } from '../sim/state.ts';
export const presets = ['Low', 'Balanced', 'High', 'Ultra'];
export function budget(o: Opts, views: number) {
  const d = o.detail,
    split = Math.max(1, views);
  return {
    lights: o.lighting ? Math.floor([0, 20, 40, 80][d] / Math.sqrt(split)) : 0,
    particles: (o.particles * [0.3, 0.7, 1, 1.25][d]) / (split > 2 ? 1.4 : 1),
    weather: o.weather && d > 0,
    flash: o.flash && !o.reduced,
    accents: o.weather && !o.reduced ? Math.floor([0, 10, 24, 48][d] / split) : 0,
  };
}
export function intensity(s: State) {
  if (s.phase !== 'play') return 0;
  if (s.goalDone) return 3;
  if (s.bossOn || s.groups.length > 3 || s.shots.length > 14) return 2;
  return s.shots.length || s.players.some((p) => p.shotT > 0) || s.groups.length ? 1 : 0;
}
export function headline(r: Pick<State, 'saved' | 'largest' | 'deaths'>) {
  if (r.saved >= 3) return 'WORKERS WALK FREE';
  if (r.largest >= 40) return 'SKYLINE CUT DOWN TO SIZE';
  if (r.deaths >= 5) return 'SAFETY REVIEW PENDING';
  return r.deaths ? 'CREW BEATS THE ODDS' : 'CLEAN SWEEP ON SITE';
}

import { META, MISSIONS, REGIONS } from '../content/campaign.ts';
export const siteTitle = (id: number) =>
  id ? REGIONS[META[id].region].name + '  ' + id + '/' + MISSIONS.length : 'HOME TURF';
export function sceneMotion(effect: string | undefined, t: number, allowFlash: boolean, shake: number) {
  return {
    flash: allowFlash && effect === 'flash' ? Math.max(0, 1 - t / 14) : 0,
    shake: effect === 'shake' || effect === 'boom' ? Math.max(0, 7 - t * 0.12) * shake : 0,
  };
}
