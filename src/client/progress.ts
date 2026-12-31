import {intermediate} from '../content/series.ts';
import {SITE_COUNT} from '../content/sites.ts';
import type { Finish, State } from '../sim/state.ts';
import { contractFor } from '../content/contracts.ts';
import { UNIFORM_CLEARS } from './field-guide.ts';
import { HERO } from '../content/heroes.ts';

interface RecordLine {
  high?:number;clean?:number;
  best: number;
  rescued: number;
  medal: number;
  contract: boolean;
}
// A speculative extraction can be undone by a corrected input.
export function presentedState(s: State, stable?: State) {
  if (s.phase !== 'won') return s;
  return s.result && stable?.phase === 'won' && stable.mission === s.mission && stable.result?.tick === s.result.tick
    ? stable
    : undefined;
}

export interface Book {
  stamps: Record<string, boolean>;
  runs: Record<string, RecordLine>;
  mastery: Record<string, number>;
  badge: boolean;
  expert?:number[];variations?:string[];uniforms?: string[];
}
export function bookFrom(raw: unknown): Book {
  const data = raw as Partial<Book> | null,
    book: Book = { stamps: {}, runs: {}, mastery: {}, badge: data?.badge !== false };
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  for (const [id, n] of Object.entries(data?.mastery ?? {}))
    if (Object.hasOwn(HERO, id) && count(n)) book.mastery[id] = n;
  if(Array.isArray(data?.expert))book.expert=[2,13,29].filter(m=>data.expert!.includes(m));
  if(Array.isArray(data?.variations))book.variations=Object.keys(book.mastery).filter(id=>book.mastery[id]>=3&&data.variations!.includes(id));
  if (Array.isArray(data?.uniforms)) {
    const unlocked = Object.keys(book.mastery).filter(id =>
      book.mastery[id] >= UNIFORM_CLEARS && data.uniforms!.includes(id));
    if (unlocked.length) book.uniforms = unlocked;
  }
  for (const [key, r] of Object.entries(data?.runs ?? {})) {
    if (
      !/^[a-z0-9-]+\/[0-2]\/[01]$/.test(key) ||
      !r ||
      !count(r.best) ||
      !r.best ||
      !count(r.rescued) ||
      ![1, 2, 3].includes(r.medal)
    )
      continue;
    book.runs[key] = { ...(r.clean&&count(r.clean)?{clean:r.clean}:{}),...(r.high!==undefined&&count(r.high)?{high:r.high}:{}), best: r.best, rescued: r.rescued, medal: r.medal, contract: r.contract === true };
  }
  for (let m = 1; m <= SITE_COUNT; m++) {
    const { id, revised } = contractFor(m);
    if (revised && data?.stamps?.[id] === true) book.stamps[id] = true;
  }
  return book;
}
export const recordKey = (id: string | number, diff: number, assisted: boolean) =>
  [id, diff, Number(assisted)].join('/');
export const medal = (f: Finish) => 1 + Number(f.contract) + Number(!f.deaths && !f.wipes);
export const clock = (ticks: number) => Math.floor(ticks / 3600) + 'm ' + ((ticks % 3600) / 60).toFixed(2) + 's';
export function workers(book: Book): number {
  const top = new Map<number, number>();
  for (const [key, line] of Object.entries(book.runs)) {
    const id = Number(key.split('/')[0]);
    if (id >= 1 && id <= SITE_COUNT) top.set(id, Math.max(top.get(id) ?? 0, line.rescued));
  }
  return [...top.values()].reduce((a, b) => a + b, 0);
}
/** Records one run. Everyone who played it on this device earns clears for their own hero. */
export function award(
  profile: { book: Book; cleared: number[] },
  f: Finish,
  seats: { slot: number; joined: number }[],
): boolean {
  const crew = f.crew.filter((p) => !p.bot && seats.some((q) => q.slot === p.slot && q.joined === p.joined));
  if (!crew.length || f.operation.startsWith('practice-') || f.operation === 'yard' || f.operation==='studio'|| intermediate(f.operation,f.mission,f.round)) return false;
  const { book, cleared } = profile,
    key = recordKey(f.operation || f.mission, f.diff, f.assisted),
    old = book.runs[key];
  book.runs[key] = {
    ...(crew[0].high===undefined?{}:{high:Math.max(old?.high??0,...crew.map(q=>q.high??0))}),
    ...(!f.deaths&&!f.wipes?{clean:Math.min(old?.clean??Infinity,f.elapsed)}:old?.clean?{clean:old.clean}:{}),
    best: Math.min(old?.best ?? Infinity, f.elapsed),
    rescued: Math.max(old?.rescued ?? 0, f.saved),
    medal: Math.max(old?.medal ?? 0, medal(f)),
    contract: f.contract || !!old?.contract,
  };
  if (f.operation) return true;
  if(f.expert&&[2,13,29].includes(f.mission))book.expert=[...new Set([...(book.expert??[]),f.mission])];
  const spec = contractFor(f.mission);
  if (f.contract && spec.revised) book.stamps[spec.id] = true;
  if (!cleared.includes(f.mission)) profile.cleared = [...cleared, f.mission].sort((a, b) => a - b);
  for (const hero of new Set(crew.map((p) => p.hero))) book.mastery[hero] = (book.mastery[hero] ?? 0) + 1;
  return true;
}

export function achievements(book:Book){
  const runs=Object.entries(book.runs);
  return [
    {name:'First shift',goal:'Finish a mission',earned:runs.some(([k])=>/^\d+\//.test(k))},
    {name:'Clean boots',goal:'Earn a gold medal',earned:runs.some(([,r])=>r.medal===3)},
    {name:'Full canteen',goal:'Rescue 12 workers',earned:workers(book)>=12},
    {name:'Foreman',goal:'Reach rank V',earned:Object.values(book.mastery).some(n=>n>=10)},
    {name:'Port of call',goal:'Clear Liquid Assets',earned:runs.some(([k])=>k.startsWith('40/'))},
    {name:'Overtime',goal:'Win a New Game Plus site',earned:runs.some(([k])=>k.startsWith('plus-'))},
    {name:'Night watch',goal:'Extract after 90s of Siege',earned:runs.some(([k,r])=>k.startsWith('party-siege/')&&(r.high??0)>=90)},
    {name:'Full card',goal:'Complete all five events',earned:new Set(runs.filter(([k])=>k.startsWith('party-')).map(([k])=>k.split('/')[0])).size>=5},
  ];
}
