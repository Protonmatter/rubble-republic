import type { State, Prop } from '../sim/state.ts';
import { TS } from '../sim/math.ts';

type Rule =
  'event' | 'all' | 'rubble' | 'clean' | 'drop' | 'scaffold' | 'wave' | 'cables' | 'chimney' | 'sacs' | 'orbit';
interface Contract {
  id: string;
  title: string;
  rule: Rule;
  target: number;
  revised: boolean;
}
const authored: Partial<Record<number, [Rule, string, number?]>> = {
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
const contracts = Array.from({ length: 33 }, (_, id): Contract => {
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
  if (mode === 'yard') return '';
  if (mode === 'survival' || mode === 'rush' || (campaignRules(s) && contractFor(s.mission).rule === 'clean')) {
    if (s.wipes || s.phase === 'lost') return 'MISSED';
    return s.phase === 'won' && (mode !== 'rush' || s.mission === 32) ? 'DONE' : 'ON TRACK';
  }
  return s.contract ? 'DONE' : 'BONUS';
}
// The attachment can break directly or leave the map with a falling arm.
export function markLoadSupports(s: State, owner: number, cells: readonly number[]) {
  if (s.mission !== 10 && s.mission !== 24 && s.mission !== 29) return;
  for (const o of s.props) {
    if (o.k !== 'load' || o.on || o.ground || o.t <= 0) continue;
    const x = Math.floor(o.x / TS), y = Math.floor((o.y - o.h - o.t - 4) / TS);
    if (cells.includes(y * s.W + x)) releaseLoad(s, o, owner);
  }
}
// A break and a real detachment must agree on the same piece of scenery.
export function markCut(s: State, x: number, y: number, owner: number) {
  if (!s.players[owner]?.on || !campaignRules(s)) return;
  markLoadSupports(s, owner, [y * s.W + x]);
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
  if (!s.players[owner]?.on || !campaignRules(s)) return;
  o.n = o.by = owner;
  if (s.mission === 10 && o.s === 'tnt') o.crewTnt = true;
  if (s.mission === 24 && o.s === 'sac') {
    s.feats |= o.x < 80 * 16 ? 1 : 2;
    if (s.feats === 3) s.contract = true;
  }
  if (s.mission === 29 && s.done >= s.need) s.contract = true;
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
  if (mode === 'rush' || mode === 'survival') {
    s.contract = !s.wipes;
    return;
  }
  if (mode === 'yard') {
    s.contract = false;
    return;
  }
  if (mode === 'dock') return;
  const spec = contractFor(s.mission);
  switch (spec.rule) {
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
