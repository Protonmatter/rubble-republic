import {SITE_COUNT} from "../src/content/sites.ts";
// node tools/balance-report.ts reports/*.jsonl
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

interface Attempt {
  mission: number;
  players: number;
  seed: number;
  attempt: number;
  won: boolean;
  wipes: number;
}
export function summarize(rows: Attempt[], tries = 4) {
  const groups = new Map<string, Attempt[]>();
  for (const row of rows) {
    const key = [row.mission, row.players, row.seed].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  const result = {
    cases: groups.size,
    first: 0,
    noWipe: 0,
    cleared: 0,
    exhausted: [] as string[],
    incomplete: [] as string[],
  };
  for (const [key, list] of groups) {
    list.sort((a, b) => a.attempt - b.attempt);
    const won = list.at(-1)!.won;
    if (
      list.length > tries ||
      (!won && list.length !== tries) ||
      list.some((v, i) => v.attempt !== i + 1 || typeof v.won !== 'boolean' || (v.won && i !== list.length - 1))
    ) {
      result.incomplete.push(key);
      continue;
    }
    if (!won) result.exhausted.push(key);
    else result.cleared++;
    if (list[0].won) {
      result.first++;
      if (!list[0].wipes) result.noWipe++;
    }
  }
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = summarize(
    process.argv.slice(2).flatMap((path) =>
      readFileSync(path, 'utf8')
        .trim()
        .split(/\r?\n/)
        .map((s) => JSON.parse(s)),
    ),
  );
  console.log(JSON.stringify(result, null, 2));
  if (result.incomplete.length || result.exhausted.length || result.cases !== SITE_COUNT * 10) process.exitCode = 1;
}
