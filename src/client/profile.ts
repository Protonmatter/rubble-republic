import {siteValid} from '../content/sites.ts';
import type { Save } from './ui.ts';
import { ACTIONS, DEFAULT_BINDS } from './input.ts';
import { bookFrom } from './progress.ts';
import { gridFrom } from '../content/operations.ts';
import { heroesFor, hatsFor } from '../content/campaign.ts';

// Validate fields independently. Losing a key binding should never cost a clear.
export function readProfile(raw: unknown): Save {
  const data = raw as Partial<Save> | null;
  const s = data?.v === 1 ? data : {};
  const cleared = [
    ...new Set((Array.isArray(s.cleared) ? s.cleared : []).filter((n) => siteValid(n))),
  ].sort((a, b) => a - b);
  const binds = structuredClone(DEFAULT_BINDS);
  for (const action of ACTIONS) {
    const keys = s.binds?.[action];
    if (Array.isArray(keys) && keys.every((k) => typeof k === 'string' && /^[a-z0-9]+$/i.test(k)))
      binds[action] = keys.slice(0, 2);
  }
  for(const added of ['order','reserve'] as const){
    if(!Array.isArray(s.binds?.[added])){
      binds[added]=binds[added].filter(key=>!ACTIONS.some(a=>a!==added&&binds[a].includes(key)))
    }
  }
  const level = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(v, 1)) : fallback;
  const diff = s.rules?.diff === 2 ? 2 : s.rules?.diff === 0 ? 0 : 1;
  return {
    v: 1,
    cleared,
    binds,
    book: bookFrom(s.book),
    grid: gridFrom(s.grid),
    hero: s.hero && heroesFor(cleared).includes(s.hero) ? s.hero : 'mags',
    hat: s.hat && hatsFor(cleared).includes(s.hat) ? s.hat : 0,
    name: typeof s.name === 'string' ? s.name.slice(0, 14) : '',
    server: typeof s.server === 'string' ? s.server : '',
    rules: { diff, lock: s.rules?.lock === true, lives: [5, 3, 0][diff] },
    opt: {
      speech:s.opt?.speech===true,
      detail: s.opt && [0,1,2,3].includes(s.opt.detail) ? s.opt.detail : s.opt?.low ? 0 : 1,
      particles: level(s.opt?.particles, 1),
      lighting: s.opt?.lighting !== false, weather: s.opt?.weather !== false,
      reduced: s.opt?.reduced === true, flash: s.opt?.flash !== false,
      sfx: level(s.opt?.sfx, 0.8),
      music: level(s.opt?.music, 0.55),
      ambience: level(s.opt?.ambience, Math.min(0.6, level(s.opt?.sfx, 0.8))),
      shake: level(s.opt?.shake, 1),
      fps: s.opt?.fps === true,
      low: s.opt?.low === true,
    },
  };
}
