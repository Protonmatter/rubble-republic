import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import type { Job } from './operations.ts';
import { META } from './campaign.ts';
import { LEVELS } from './missions.ts';
import { ENEMIES } from './enemies.ts';

export const MOD = {
  low: 1,
  volatile: 2,
  double: 4,
  dark: 8,
  one: 16,
  roulette: 32,
  lava: 64,
  wind: 128,
  giant: 256,
  ammo: 512,
};
// Feet stay at the simulation origin. Only the visible body and attack target grow.
export const enemyScale = (flags: number | undefined, boss?: boolean) =>
  !boss && ((flags ?? 0) & MOD.giant) ? 1.6 : 1;

export const LABELS = [
  'Low gravity',
  'Exploding enemies',
  'Double demolition',
  'Blackout',
  'Brittle terrain',
  'Weapon shuffle',
  'Rising lava',
  'Gale',
  'Giants',
  'Infinite TNT',
];
export const PARTIES = ['derby', 'king', 'relay', 'duo', 'siege'] as const;
export type Party = (typeof PARTIES)[number];
export const events: Record<Party, [string, string]> = {
  derby: ['Demolition Derby', 'Break the most tower blocks in 60 seconds. Built cover scores nothing.'],
  king: ['King of the Site', 'Own the striped pad alone for points over 60s.'],
  relay: ['Rubble Relay', 'Run to the flags in turn. Swap runners each leg.'],
  duo: ['Double Trouble', 'Destroy both machines in a shared arena.'],
  siege: ['Endless Siege', 'Survive 45s. Extract or stay for more waves.'],
};
function base(mode: Job['mode'], name: string, brief: string, mission: number, key: string): Job {
  return { mode, key, name, brief, mission, seed: 9841 + mission, hero: '', grid: '' };
}
export function party(id: Party): Job {
  return { ...base('party', ...events[id], 7, 'party-' + id), party: id };
}
export function remix(id: number, flags: number, plus = false): Job {
  const m = META[id],
    mode = plus ? 'plus' : 'remix';
  if (!m || !Number.isInteger(flags) || flags < 0 || flags > 1023) throw Error('Unknown site or rule');
  return {
    ...base(mode, (plus ? 'NG+ / ' : 'Mix / ') + m.name, m.brief, id, mode + '-' + id + '-' + flags),
    flags,
  };
}
export function altered(id: number, job: Job): Builder {
  const b = LEVELS[id](),
    flags = job.flags ?? 0;
  if (job.mode === 'plus') {
    const changes: Record<string, string> = {
      guard: 'surveyor',
      lobber: 'rigger',
      shield: 'scrapper',
      jet: 'skimmer',
      medic: 'welder',
      cloaker: 'diver',
      hound: 'miner',
      sniper: 'watchman',
    };
    for (const e of b.ents) if (!e.mark && !ENEMIES[e.k].boss && changes[e.k]) e.k = changes[e.k];
    if (id % 2) b.mods.wind = -2;
    else b.mods.ice = true;
    b.mods.weather = id % 2 ? 'rain' : 'snow';
    if (b.goal !== 'boss') b.wave(9, 'skimmer', 1, b.start.x + 3, Math.max(2, b.start.y - 5));
  }
  if (flags & MOD.low) b.mods.grav = 0.54;
  if (flags & MOD.dark) b.mods.dark = true;
  if (flags & MOD.wind) b.mods.wind = 4;
  if (flags & MOD.lava) b.chaser = { k: 'lava', d: 'up', at: b.H + 4, v: 0.19 };
  return b;
}
export function eventLevel(id: Party,lane?:number): Builder {
  const b = new Builder(68, 34, 962);
  b.rect(0, 24, 68, 10, T.BEDROCK).begin(5, 24).end(63, 24);
  b.goal = 'survive';
  b.need = id === 'siege' ? 45 : 60;
  if (id === 'derby') {
    for (let x = 12; x < 62; x += 9) b.rect(x, 15, 6, 9, x % 2 ? T.BRICK : T.WOOD).set(x + 1, 21, T.TNT);
    b.crate(9, 'bazooka', 24);
  } else if (id === 'king') {
    b.rect(28, 24, 12, 1, T.GRATE).sign(34, 'Hold this pad alone', 24);
    for (const x of [15, 50]) b.pipes(x, 24);
    for (let t = 6; t < 60; t += 6) b.wave(t, 'miner', 2, t % 12 ? 58 : 8, 24);
  } else if (id === 'relay') {
    b.goal = 'relay';
    b.need = 4;
    for (const x of lane===1?[12,30,48]:lane===2?[21,39,51]:[19,32,44]) b.rect(x, 22, 2, 2, T.WOOD);
    if(lane)b.sign(5,lane===1?'West towers cleared':'East towers cleared',24);
    b.sign(8, 'Turn').sign(57, 'Turn');
  } else if (id === 'duo') {
    b.boss('hrone', 30, 24).boss('hrtwo', 47, 20).crate(11, 'chain', 24).crate(55, 'bazooka', 24);
    b.goal = 'boss';
    b.need = 1;
  } else {
    b.crate(15, 'chain', 24).crate(52, 'well', 24).tower(32, 24, 8);
  }
  return b;
}

export const W = 28,
  H = 12;
export const PALETTE: Record<string, [string, string]> = {
  '0': ['Erase', '#241e32'],
  '1': ['Wood', '#c98453'],
  '2': ['Brick', '#bf5049'],
  '3': ['TNT', '#ff3425'],
  '4': ['Steel', '#747d98'],
  '5': ['Glass', '#68c9dd'],
  '6': ['Ladder', '#9f7644'],
  '7': ['Concrete', '#bab0ae'],
  '8': ['Ice', '#b6faff'],
  '9': ['Spring', '#85c657'],
  A: ['Acid', '#b0ef52'],
  P: ['Spikes', '#ad7299'],
  G: ['Guard', '#9c698b'],
  R: ['Rigger', '#c78761'],
  B: ['Barrel', '#e44f2d'],
  F: ['Worker', '#3eb0b6'],
  C: ['Weapon', '#cb8551'],
  V: ['Rescue goal','#45a3e6'],
  K: ['Checkpoint','#edb4e5'],
  T: ['Target', '#ffa842'],
  S: ['Spawn', '#5ad890'],
  X: ['Extract', '#ffdc67'],
};
export function starter() {
  return '0'.repeat(W * (H - 2)) + '0000000000011000011000000000' + '0S000C0000G1100T01100F0000X0';
}
export function blueprint(raw: string): string {
  if (raw.length > 2048) throw Error('Blueprint too large');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error('Invalid blueprint JSON');
  }
  const g = data?.tiles;
  if (
    data?.v !== 1 ||
    typeof g !== 'string' ||
    g.length !== W * H ||
    [...g].some((k) => !Object.hasOwn(PALETTE, k))
  )
    throw Error('Expected a 28 x 12 version 1 blueprint');
  for (const k of ['S', 'X']) {
    const i = g.indexOf(k);
    if (i < 0 || g.lastIndexOf(k) !== i) throw Error('Mark exactly one spawn and one exit');
    if (i < W || g[i - W] !== '0' || (i + W < g.length && !/[1245789]/.test(g[i + W])))
      throw Error('Start and exit need headroom and solid ground');
  }
  if(g.includes('V')&&g.includes('T'))throw Error('Choose targets or rescue goals, not both');
  if(g.includes('K')){
    const i=g.indexOf('K');
    if(i!==g.lastIndexOf('K') || i<W || g[i-W]!=='0' || (i+W<g.length&&!/[1245789]/.test(g[i+W])))throw Error('One checkpoint with headroom and a floor');
  }
  if ((g.match(/[GR]/g)?.length ?? 0) > 24 || (g.match(/[BCFTKV]/g)?.length ?? 0) > 48)
    throw Error('Limit 24 enemies and 48 objects');
  return g;
}
export function workshop(grid: string): Job {
  grid = blueprint(JSON.stringify({ v: 1, tiles: grid }));
  return {
    ...base(
      'studio',
      'Site workshop',
      grid.includes('V')?'Rescue marked workers and leave.':grid.includes('T') ? 'Destroy targets and leave.' : 'Reach extraction.',
      9,
      'studio',
    ),
    grid,
  };
}
export function customLevel(grid: string): Builder {
  const b = new Builder(W + 4, H + 6, 46),
    mat = [0, T.WOOD, T.BRICK, T.TNT, T.STEEL, T.GLASS, T.LADDER, T.CONCRETE, T.ICE, T.BOUNCE];
  b.rect(0, H + 3, W + 4, 3, T.BEDROCK);
  b.goal = 'escape';
  b.need = 0;
  for (let i = 0; i < grid.length; i++) {
    const x = 2 + (i % W),
      y = 4 + Math.floor(i / W),
      k = grid[i];
    if (k === 'S') b.begin(x, y);
    else if (k === 'X') b.end(x, y);
    else if(k==='K')b.cp(x,y);
    else if(k==='V'){b.prop('cap',x,y,{s:'vip'});b.need++;b.goal='rescue'}
    else if (k === 'T') {
      b.prop('target', x, y);
      b.need++;
      b.goal = 'targets';
    } else if (k === 'C') b.crate(x, 'chain', y);
    else if (k === 'F') b.cap(x, y);
    else if (k === 'B') b.barrels([x], y);
    else if (k === 'G' || k === 'R') b.foe(k === 'G' ? 'guard' : 'rigger', x, y);
    else b.set(x, y - 1, k === 'A' ? T.ACID : k === 'P' ? T.SPIKE : mat[Number(k)]);
  }
  return b;
}
