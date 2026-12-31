import {training} from '../content/drills.ts';
import { customLevel, altered, eventLevel, type Party } from '../content/break.ts';
import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { LEVELS } from './missions.ts';
import { META, contractName } from './campaign.ts';

export const RUSH = [6, 11, 16, 21, 26, 30, 31, 32];
export const MODES = ['weekly', 'survival', 'rush', 'dock', 'dig', 'yard'] as const;
export type Mode = (typeof MODES)[number];
export interface Job {
  mode: Mode|'remix'|'plus'|'party'|'studio'|'practice';
  flags?:number;
  party?:Party;
  key: string;
  name: string;
  brief: string;
  mission: number;
  seed: number;
  hero: string;
  grid: string;
}
export const GRID_W = 14,
  GRID_H = 7;
export const gridFrom = (v: unknown): string =>
  typeof v === 'string' && /^[0-3]{98}$/.test(v) ? v : '0'.repeat(GRID_W * GRID_H);
export function operation(mode: Mode, utc: number, grid?: string): Job {
  const week = Math.floor((utc - Date.UTC(1970, 0, 5)) / 604800000);
  const seed = (Math.imul(week, 1103515245) + 12345) >>> 0;
  const id = [1, 2, 3, 4, 5, 7, 8, 9, 12, 13, 14, 15, 17, 18, 19, 20, 22, 23, 24, 25, 27, 28, 29][seed % 23];
  const plan: Record<Mode, [string, string, number, string]> = {
    weekly: ['Weekly / ' + META[id].name, META[id].brief, id, ['mags', 'ton', 'sparks'][(seed >>> 8) % 3]],
    survival: ['Last Shift', 'Hold the office for 120 seconds, then evacuate.', 10, ''],
    rush: ['Boss Rush', 'Eight fights. Board the ship after each fight.', 6, ''],
    dock: ['Crane Strike', 'Free two workers and drop the tower on the booth.', 7, 'pip'],
    dig: ['Deep Storage', 'Dig down and destroy both buried depots.', 8, 'etta'],
    yard: ['Test Yard', 'Break through your design and board the ship.', 9, ''],
  };
  const [name, brief, mission, hero] = plan[mode];
  return {
    mode,
    key: mode === 'weekly' ? 'week-' + week + '-v2' : mode,
    name,
    brief,
    mission,
    hero,
    seed: mode === 'weekly' ? seed : 937,
    grid: gridFrom(grid),
  };
}
export function bonus(job: Job | null, id: number): string {
  if(job?.mode==='practice'||job?.mode==='studio')return 'Practice only';
  if(job?.party||job?.flags!==undefined)return 'Finish without retrying';
  if (job?.mode === 'dock') return 'Rescue both before collapse';
  if (job?.mode === 'dig') return 'Find both tunnel workers';
  if (job?.mode === 'yard') return 'Practice only';
  if (job?.mode === 'survival' || job?.mode === 'rush') return 'Finish without retrying';
  return contractName(id);
}
export function levelFor(id: number, job: Job | null): Builder {
  if (!job) return LEVELS[id]();
  if(job.mode==='practice')return training(job);
  if(job.mode==='plus'||job.mode==='remix')return altered(id,job);
  if(job.party)return eventLevel(job.party);
  if(job.mode==='studio')return customLevel(job.grid);
  if (job.mode === 'dock') {
    const b = new Builder(84, 36, job.seed);
    b.land(
      [
        [0, 26],
        [84, 26],
      ],
      { mat: T.CONCRETE },
    ).begin(5, 26);
    b.sign(8, 'MONOLITH rule 7. Never look up.').house(14, 26, 10, 2, { wall: T.WOOD, foe: ['guard'] });
    b.prop('cap', 18, 26, { s: 'vip' }).prop('cap', 30, 26, { s: 'vip' });
    b.sign(36, 'Cut both striped feet. Aim low. Retry if you miss.');
    b.tower(43, 26, 9, 'guard').prop('booth', 45, 26, { w: 14, h: 18 });
    b.barrels([56, 57])
      .foe('shield', 61)
      .house(64, 26, 9, 2, { foe: ['lobber'] })
      .end(78, 26);
    b.goal = 'demolition';
    b.need = 3;
    b.mods.weather = 'rain';
    return b;
  }
  if (job.mode === 'dig') {
    const b = new Builder(90, 44, job.seed);
    b.land(
      [
        [0, 20],
        [90, 20],
      ],
      { depth: 12 },
    ).begin(4, 20);
    b.prop('mechsuit', 10, 20).sign(7, '{up} board. Down + {melee} drill. {spec} eject.');
    b.sign(18, 'Dig here. Two depots below. No paid breaks.').rect(24, 20, 46, 6, T.BEDROCK);
    b.clear(20, 28, 55, 6).back(20, 28, 55, 6, 3).rect(19, 34, 57, 1, T.BEDROCK);
    b.ladder(73, 19, 33).cap(24, 34).cap(66, 34).clear(17, 28, 3, 6).foe('guard', 31, 34).foe('guard', 54, 34);
    for (const x of [36, 58]) b.prop('target', x, 34).rect(x - 4, 29, 2, 5, T.BRICK);
    b.goal = 'targets';
    b.need = 2;
    b.end(84, 20);
    return b;
  }
  if (job.mode === 'yard') {
    const b = new Builder(48, 30, job.seed);
    b.land([
      [0, 22],
      [48, 22],
    ])
      .begin(5, 22)
      .end(43, 22);
    for (let i = 0; i < job.grid.length; i++)
      b.set(16 + (i % GRID_W), 15 + Math.floor(i / GRID_W), [T.AIR, T.WOOD, T.BRICK, T.TNT][Number(job.grid[i])]);
    b.goal = 'escape';
    return b;
  }
  const b = LEVELS[id]();
  if (job.mode === 'survival') {
    b.need = 120;
    for (const p of b.props) if (p.k === 'sign') p.s = 'Hold out for two minutes';
    for (let i = 0; i < 8; i++)
      b.wave(74 + 6 * i, ['jet', 'hound', 'shield', 'bomber'][i % 4], 3, i % 2 ? 18 : 101, i % 4 === 0 ? 14 : 32);
  }
  return b;
}
