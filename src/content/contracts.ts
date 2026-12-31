import {intermediate} from './series.ts';
import {SITE_COUNT} from '../content/sites.ts';
import type { State, Prop } from '../sim/state.ts';
import { TS } from '../sim/math.ts';

type Rule =
  'rail' | 'event' | 'all' | 'rubble' | 'clean' | 'drop' | 'scaffold' | 'wave' | 'cables' | 'chimney' | 'sacs' | 'orbit';
interface Contract {
  id: string;
  title: string;
  rule: Rule;
  target: number;
  revised: boolean;
}
const authored: Partial<Record<number, [Rule, string, number?]>> = {
  41:['rail','Keep the ticket booth standing'],
  42:['rail','Save the signal operator before releasing the span'],
  43:['rail','Keep emergency lighting intact'],
  44:['rail','Stop a sweep and keep both ladders'],
  45:['rail','Bring the whole shift home without a wipe'],
  46:['rail','Regroup at the signal box in 60 seconds'],
  47:['rail','Protect the workshop carriage'],
  48:['rail','Preserve the passenger carriage'],
  33:['all','Collect the three stevedores'],
  34:['rubble','Scrap 35 tiles',35],
  35:['all','Rescue the valve crew'],
  36:['drop','Drop 14 tiles in one swing',14],
  37:['clean','Blackout without retrying'],
  38:['rubble','Excavate 45 tiles',45],
  39:['all','Evacuate the full crew'],
  40:['clean','Sink it without retrying'],
  1: ['event', 'Free a worker'],
  2: ['event', 'Drop the tower on the booth'],
  3: ['event', 'Save the worker below bridge 1'],
  4: ['all', 'Free every worker'],
  5: ['scaffold', 'Drop the marked scaffold before the Paver'],
  10: ['wave', 'Hit a wave with a hanging TNT load'],
  13: ['chimney', 'Drop the chimney before the cart arrives'],
  24: ['sacs', 'Cut both hanging sacs', 2],
  29: ['orbit', 'Drop the crane load after all 3 anchors'],
  19: ['cables', 'Ride two cables and reach the far bank', 2],
};
const recurring: [Rule, string, number][] = [
  ['rubble', 'Break 30 tiles', 30],
  ['clean', 'Finish without retrying', 1],
  ['drop', 'Drop 12 tiles together', 12],
];
const contracts = Array.from({ length: SITE_COUNT+1 }, (_, id): Contract => {
  const [rule, title, target = 1] = authored[id] ?? recurring[id % 3];
  const revised = id > 4 && !!authored[id];
  return { id: 'm' + id + '-' + rule + '-1', title, rule, target, revised };
});
export const contractFor = (id: number): Contract => contracts[id];
export const contractName = (id: number): string => contractFor(id).title;
export function campaignRules(s: State) {
  return !s.job || s.job.mode === 'weekly';
}
export function contractStatus(s: State) {
  const mode = s.job?.mode;
  if (mode === 'yard'||mode==='studio') return '';
  if (s.job?.party||s.job?.flags!==undefined||mode === 'survival' || mode === 'rush' || (campaignRules(s) && contractFor(s.mission).rule === 'clean')) {
    if (s.wipes || s.phase === 'lost') return 'MISSED';
    return s.phase === 'won' && (!s.job||!intermediate(s.job.key,s.mission,s.job.party)) ? 'DONE' : 'ON TRACK';
  }
  if ((s.mission === 43 || s.mission === 44) && s.feats & RAIL_DAMAGE) return 'MISSED';
  return s.contract ? 'DONE' : 'BONUS';
}
// Slots 0–3 identify current crew. Effects survive the person who triggered them,
// but a replacement in the same seat must not receive personal kill credit.
export const FORMER_CREW = 4;
export function crewCause(s: State, by: number) {
  return by === FORMER_CREW || !!s.players[by]?.on;
}
export function retireCause(s: State, slot: number) {
  for(const g of s.groups)if(g.owner===slot)g.owner=FORMER_CREW;
  for (const fire of s.fires) if (fire.by === slot) fire.by = FORMER_CREW;
  // A projectile can fly or burn down its fuse long after its owner leaves.
  for (const shot of s.shots) if (shot.own === slot) shot.own = FORMER_CREW;
  for (const enemy of s.ents) if (enemy.toss > 0 && enemy.by === slot) enemy.by = FORMER_CREW;
  for (const blast of s.blasts) {
    // Player blasts use own directly. Environmental blasts keep their damage
    // rules and original source, but the seat can no longer take credit.
    if (blast.own === slot) blast.own = FORMER_CREW;
    if (blast.by === slot) blast.retired = true;
  }
  for (const prop of s.props) {
    if (prop.cutBy === slot) prop.cutBy = FORMER_CREW;
    if (prop.by !== slot) continue;
    prop.by = FORMER_CREW;
    // Only these two props use n for personal crush credit.
    if ((prop.k === 'load' || prop.k === 'roller') && prop.n === slot) prop.n = -1;
  }
  for (const [i, q] of s.dq.entries())
    if (typeof q !== 'number' && q.owner === slot) s.dq[i] = { cell: q.cell, owner: FORMER_CREW };
}
function loadContract(s: State) {
  return s.mission === 10 || s.mission === 24 || s.mission === 29;
}
const hanging = (o: Prop) => o.k === 'load' && !o.on && !o.ground && o.t > 0;
const hookRow = (o: Prop) => Math.floor((o.y - o.h - o.t - 4) / TS);

// A queued stability check can originate from debris or from another cut on the
// same structure. Credit the severed support only when the hook actually falls.
export function markLoadSupports(s: State, owner: number, cells: readonly number[]) {
  if (!loadContract(s)) return;
  for (const o of s.props) {
    if (!hanging(o)) continue;
    const hook = hookRow(o) * s.W + Math.floor(o.x / TS);
    if (cells.includes(hook)) releaseLoad(s, o, o.cutBy ?? owner);
  }
}
export function clearPendingCuts(s: State) {
  if (loadContract(s)) for (const o of s.props) if (o.cutBy !== undefined) delete o.cutBy;
}
// Losing an original fixture is permanent for this run, even if a collapse
// fills the same cell or a retry reconstructs the entire level.
export const RAIL_DAMAGE = 1 << 12;
export function markRailDamage(s: State, x: number, y: number) {
  if ((s.mission === 43 && y === 20 && (x === 41 || x === 86)) ||
      (s.mission === 44 && y >= 18 && y <= 23 && (x === 18 || x === 62))) {
    s.feats |= RAIL_DAMAGE;
  }
}

export function markCut(s: State, x: number, y: number, owner: number) {
  if (!campaignRules(s)) return;
  if (loadContract(s)) {
    for (const o of s.props) {
      if (!hanging(o)) continue;
      const hookX = Math.floor(o.x / TS), hookY = hookRow(o);
      if (o.mastBase !== undefined) {
        // Follow the L from the hook to the foot, excluding the counterweight.
        const mast = o.mastBase % s.W;
        const armCut = y === hookY && x >= Math.min(hookX, mast) && x <= Math.max(hookX, mast);
        // Removing the ground tile immediately beneath the foot also severs
        // the support. A cut still counts only if the hook actually detaches.
        const footingY = Math.floor(o.mastBase / s.W) + 1;
        const mastCut = x === mast && y >= hookY && y <= footingY;
        if (armCut || mastCut) o.cutBy ??= owner;
      }
      if (x === hookX && y === hookY) releaseLoad(s, o, o.cutBy ?? owner);
    }
  }
  if (!crewCause(s, owner)) return;
  if (s.mission === 13 && x >= 201 && x <= 203 && y >= 14 && y <= 25) s.cutTick = s.tick;
  if (s.mission === 5 && (x === 173 || x === 177) && y >= 9 && y <= 16) s.cutTick = s.tick;
}
export function markDrop(s: State, x0: number, x1: number, y0: number, y1: number, count: number) {
  if (s.tick !== s.cutTick || y1 - y0 < 3 || count < 5 || !campaignRules(s)) return;
  if (s.mission === 13 && x0 <= 203 && x1 >= 201 && y0 <= 15 && s.props.some((o) => o.k === 'cart' && o.x < 201 * 16))
    s.contract = true;
  if (s.mission === 5 && s.chP < 173 * 16 && x0 <= 177 && x1 >= 173 && y0 <= 13) s.contract = true;
}
export function releaseLoad(s: State, o: Prop, owner: number) {
  if (!crewCause(s, owner) || !campaignRules(s)) return;
  o.by = owner;
  o.n = owner === FORMER_CREW ? -1 : owner;
  if (s.mission === 10 && o.s === 'tnt') o.crewTnt = true;
  if (s.mission === 24 && o.s === 'sac') {
    s.feats |= o.x < 80 * 16 ? 1 : 2;
    if (s.feats === 3) s.contract = true;
  }
  if (s.mission === 29 && s.done >= s.need){
    s.contract=true;
    if(s.cutTick>=0&&s.tick-s.cutTick<=600)s.feats|=2048;
  }
}
function cables(s: State) {
  for (const p of s.players) {
    const car = s.plats.find((q) => q.id === p.plat && q.k === 'cable');
    if (!p.on || !p.alive || !p.ground || !car) {
      p.rideId = 0;
      continue;
    }
    if (p.rideId !== car.id) {
      p.rideId = car.id;
      p.rideX = car.x;
    } else if (Math.abs(car.x - p.rideX) >= 32) s.feats |= 1 << (car.id - 1);
  }
  if (
    (s.feats & (s.feats - 1)) !== 0 &&
    s.players.some((p) => p.on && p.alive && p.ground && !p.plat && p.x >= 172 * 16 && p.y <= 23 * 16)
  )
    s.contract = true;
}
export function evaluateContract(s: State) {
  const mode = s.job?.mode;
  if (mode === 'dig') {
    s.contract = s.saved === 2;
    return;
  }
  if (s.job?.party||s.job?.flags!==undefined||mode === 'rush' || mode === 'survival') {
    s.contract = !s.wipes;
    return;
  }
  if (mode === 'yard'||mode==='studio') {
    s.contract = false;
    return;
  }
  if (mode === 'dock') return;
  const spec = contractFor(s.mission);
  switch (spec.rule) {
    case 'rail':{
      if(s.mission===46&&s.goalDone&&s.time<=3600&&s.players.filter(p=>p.on).every(p=>p.alive&&Math.abs(p.x-1464)<85))s.feats|=1024;
      s.contract=s.mission===42||s.mission===46?!!(s.feats&1024):
        s.mission===43?!(s.feats & RAIL_DAMAGE):
        s.mission===44?!!(s.feats&1024)&&!(s.feats & RAIL_DAMAGE):
        s.mission===45?s.done>=s.need&&!s.wipes:
        s.props.some(o=>o.k==='ticket'&&o.hp>0);
      break
    }
    case 'all':
      s.contract = !s.props.some((o) => o.k === 'cap');
      break;
    case 'rubble':
      s.contract = s.rubble >= spec.target;
      break;
    case 'clean':
      s.contract = s.wipes === 0;
      break;
    case 'drop':
      s.contract = s.largest >= spec.target;
      break;
    case 'cables':
      cables(s);
      break;
  }
}
export function progressLabel(s: State): string {
  if (!campaignRules(s) || s.contract) return '';
  const spec = contractFor(s.mission);
  let count = 0;
  switch (spec.rule) {
    case 'rail':
      return s.mission === 45 ? ' ' + s.done + '/' + s.need : '';
    case 'cables':
    case 'sacs':
      for (let bits = s.feats; bits; bits &= bits - 1) count++;
      break;
    case 'drop':
      count = s.largest;
      break;
    case 'rubble':
      count = s.rubble;
      break;
    default:
      return '';
  }
  return ' ' + Math.min(count, spec.target) + '/' + spec.target;
}
