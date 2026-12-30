import type { Finish, State } from '../sim/state.ts';
import { contractFor } from '../content/contracts.ts';
import { HERO } from '../content/heroes.ts';

interface RecordLine {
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
}
export function bookFrom(raw: unknown): Book {
  const data = raw as Partial<Book> | null,
    book: Book = { stamps: {}, runs: {}, mastery: {}, badge: data?.badge !== false };
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  for (const [id, n] of Object.entries(data?.mastery ?? {}))
    if (Object.hasOwn(HERO, id) && count(n)) book.mastery[id] = n;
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
    book.runs[key] = { best: r.best, rescued: r.rescued, medal: r.medal, contract: r.contract === true };
  }
  for (let m = 1; m <= 32; m++) {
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
    if (id >= 1 && id <= 32) top.set(id, Math.max(top.get(id) ?? 0, line.rescued));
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
  if (!crew.length || f.operation === 'yard' || (f.operation === 'rush' && f.mission !== 32)) return false;
  const { book, cleared } = profile,
    key = recordKey(f.operation || f.mission, f.diff, f.assisted),
    old = book.runs[key];
  book.runs[key] = {
    best: Math.min(old?.best ?? Infinity, f.elapsed),
    rescued: Math.max(old?.rescued ?? 0, f.saved),
    medal: Math.max(old?.medal ?? 0, medal(f)),
    contract: f.contract || !!old?.contract,
  };
  if (f.operation) return true;
  const spec = contractFor(f.mission);
  if (f.contract && spec.revised) book.stamps[spec.id] = true;
  if (!cleared.includes(f.mission)) profile.cleared = [...cleared, f.mission].sort((a, b) => a - b);
  for (const hero of new Set(crew.map((p) => p.hero))) book.mastery[hero] = (book.mastery[hero] ?? 0) + 1;
  return true;
}
