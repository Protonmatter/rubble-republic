import {training} from '../content/drills.ts';
import {circuits,rescueRoute,rounds,eveningKey,shockKey} from './series.ts';
import { party,customLevel, altered, eventLevel, type Party } from '../content/break.ts';
import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { LEVELS } from './missions.ts';
import { META, contractName } from './campaign.ts';

export {RUSH} from './series.ts';
export const MODES = ['weekly', 'survival', 'rush', 'dock', 'dig', 'yard'] as const;
export type Mode = (typeof MODES)[number];
export interface Job {
  mode: Mode|'remix'|'plus'|'party'|'studio'|'practice';
  flags?:number; practicePhase?:number; lane?:number;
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
  if(job?.key.startsWith('practice-'))return 'Practice only';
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
  if(job.key===shockKey)return rescueSite(id);
  if(job.party)return eventLevel(job.party,job.lane);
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

export function circuit(id:keyof typeof circuits):Job{
 const c=circuits[id];
 return {...operation('rush',0),name:c.name+' circuit',brief:c.sites.length+' encounters. Board after each fight.',key:c.key,mission:c.sites[0]}
}
export function rehearse(mission:number,phase:number):Job{
 return {...operation('rush',0),key:'practice-boss-'+mission+'-'+phase,mission,practicePhase:phase,
  name:'Phase '+(phase+1)+' rehearsal',brief:'Practice only. Retry to reset the phase.'}
}
export function evening(index=0,lane=0):Job{
 const event=party(rounds[index]);
 return {...event,name:'Round '+(index+1)+' / '+event.name,key:eveningKey,lane}
}
export function portWeek(utc:number,practice=false):Job{
 const week=operation('weekly',utc),pool=[33,34,35,37,38,39];
 const mission=pool[week.seed%pool.length];
 if(!LEVELS[mission])return practice?{...week,key:'practice-'+week.key}:week;
 return {...week,mission,name:'Port week / '+META[mission].name,brief:META[mission].brief,
   key:(practice?'practice-':'')+'port-'+week.key.replace('-v2','-v3')}
}
export function aftershocks():Job{
 return {...operation('rush',0),name:'Aftershocks',mission:rescueRoute[0],key:shockKey,brief:'Find the radio crew in the quarry, cable line and flooded port.'}
}
function rescueSite(id:number){
 const b=new Builder(94,36,750+id);
 b.rect(0,26,94,10,T.BEDROCK).begin(4,26).end(88,26).cp(46,26);
 b.goal='rescue';b.need=3;
 const rescue=(x:number,y=26)=>b.prop('cap',x,y,{s:'vip'});
 if(id===2){
  b.sign(7,'Radio 1 / Roof fell in. Cut through the quarry!',26).crate(10,'seam',26);
  for(const x of [14,36,63])b.rect(x,19,4,7,T.BRICK).set(x,24,T.TNT).foe('miner',x+12,26);
  rescue(22);rescue(53);rescue(75)
 }else if(id===19){
  b.mods.ice=true;b.mods.dark=true;b.mods.weather='snow';
  b.sign(7,'Radio 2 / Power is out. Look above the cable.',26).crate(10,'flare',26);
  for(const x of [19,40,65]){
   b.plank(x,20,9).ladder(x,20,25).plat(x+3,24,4,x+3,20,1,'rail').foe('skier',x+12,26);
   rescue(x+6,20)
  }
  b.plank(82,20,10).ladder(83,20,25).end(88,20)
 }else{
  b.mods.weather='rain';
  b.sign(6,'Radio 3 / Docks flooded. Take the high walk!',26).crate(10,'foam',26);
  for(const x of [16,39,62]){
   b.rect(x,25,5,1,T.ACID).plank(x-1,21,8).ladder(x-1,21,25).foe('rigger',x+14,26);
   rescue(x+9)
  }
  b.plank(82,19,10).ladder(82,19,25).end(88,19);
 }
 return b
}
