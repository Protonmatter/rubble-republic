import {remix} from '../src/content/break.ts';import {SITE_COUNT} from '../src/content/sites.ts';
import { START_HEROES, HEROES } from '../src/content/heroes.ts';
import { newBot } from '../src/bot/bot.ts';
import { newGame, launch,startJob } from '../src/sim/step.ts';
export const flag = (k: string) => process.argv.find((a) => a.startsWith('--' + k + '='))?.split('=')[1];
export const arg = (k: string, d: number) => Number(flag(k) ?? d);
export function trial(id: number, attempt: number) {
  const players = arg('players', 1),
    seed = arg('seed', 11),
    lives = arg('lives', 60),
    start = flag('start');
  if (start !== undefined && !START_HEROES.includes(start)) throw new Error('Unknown starter');
  if (
    ![id, players, seed, lives, attempt].every(Number.isInteger) ||
    id < 1 ||
    id > SITE_COUNT ||
    players < 1 ||
    players > 4 ||
    lives < 0 ||
    attempt < 1
  )
    throw new Error('Invalid trial');
  const trialSeed = seed + id + 100 * (attempt - 1);
  const s = newGame(
    trialSeed,
    { diff: 1, lock: process.argv.includes('--lock'), lives },
    Array.from({ length: process.argv.includes('--plus') ? SITE_COUNT : id - 1 }, (_, j) => j + 1),
  );
  const mem = Array.from({ length: players }, (_, i) => newBot(seed + i + 1 + (attempt - 1) * 7));
  for (let i = 0; i < players; i++) {
    s.players[i].on = true;
    s.players[i].start = i === 0 && start ? start : HEROES[(id + i) % 3].id;
  }
  if(process.argv.includes('--plus'))startJob(s,remix(id,0,true));else launch(s,id);
  return { s, mem, trialSeed };
}
