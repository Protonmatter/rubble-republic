// Plays every mission in the real simulation. Exit code 1 if any mission is not finished.
// Usage: node tools/bot-run.ts [ids...] [--players=N] [--lives=N] [--max=SECONDS] [--verbose]
import { newGame, step, launch } from '../src/sim/step.ts';
import { botInput, newBot } from '../src/bot/bot.ts';
import { MISSIONS } from '../src/content/campaign.ts';
import { ENEMIES } from '../src/content/enemies.ts';
import { HEROES } from '../src/content/heroes.ts';
const arg = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const ids = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const players = arg('players', 1), lives = arg('lives', 60), max = arg('max', 300), tries = arg('tries', 4), seed = arg('seed', 11), verbose = process.argv.includes('--verbose');
const report=process.argv.includes('--report');
if(![players,lives,max,tries,seed].every(Number.isInteger)||players<1||players>4||lives<0||max<1||tries<1) throw new Error('Invalid bot parameters');
if(report) console.log('mission,players,reserves,seed,attempt,won,ticks,deaths,wipes,x,y,goal,done,need');
let bad = 0, all = 0; const times: number[] = [];
for (const m of MISSIONS) {
  if (ids.length && !ids.includes(m.id)) continue;
  all++;
  for (let attempt = 1; attempt <= tries; attempt++) {
  const trialSeed=seed + m.id + attempt * 100 - 100;
  const s = newGame(trialSeed, { diff: 1, lock: false, lives }, MISSIONS.filter((q) => q.id < m.id).map((q) => q.id));
  const mem = [0, 1, 2, 3].map((i) => newBot(i + 1 + seed + attempt * 7 - 7));
  for (let i = 0; i < players; i++) { s.players[i].on = true; s.players[i].start = HEROES[(m.id + i) % 3].id; }
  launch(s, m.id);
  const inp = [0, 0, 0, 0]; let won = false, t0 = 0, worst = 0, lost = 0, deaths = 0;
  while (s.tick < max * 60 && !won) {
    for (let i = 0; i < players; i++) inp[i] = botInput(s, i, mem[i]);
    const a = performance.now(); step(s, inp); const d = performance.now() - a; times.push(d); worst = Math.max(worst, d);
    if (s.phase === 'play' && !t0) t0 = s.tick;
    for (const e of s.ev) { if (e.e === 'lost') lost++; if (e.e === 'pdie') { deaths++; if (verbose && !report) console.log(`   die ${e.ty} at ${Math.floor(e.x / 16)},${Math.floor(e.y / 16)} t=${((s.tick - t0) / 60).toFixed(0)}`); } }
    if (verbose && !report && s.tick % 600 === 0) { const p = s.players[0]; console.log(`   t=${((s.tick - t0) / 60).toFixed(0)} at ${Math.floor(p.x / 16)},${Math.floor(p.y / 16)} goal ${s.goal} ${s.done}/${s.need} wig ${mem[0].wig} fail ${mem[0].fail} boss ${s.ents.filter((e) => ENEMIES[e.k].boss).map((e) => e.hp.toFixed(0))}`); }
    if (s.phase === 'won') won = true;
  }
  if (!won && attempt === tries) bad++;
  const p = s.players[0];
  if(report) console.log([m.id,players,lives,trialSeed,attempt,won,s.tick-t0,deaths,lost,Math.floor(p.x/16),Math.floor(p.y/16),s.goal,s.done,s.need].join(','));
  else console.log(`${won ? 'PASS' : 'FAIL'} ${String(m.id).padStart(2)} ${m.name.padEnd(24)} ${((s.tick - t0) / 60).toFixed(0).padStart(4)}s deaths ${String(deaths).padStart(3)} fails ${lost} kills ${s.players.reduce((q, x) => q + x.kills, 0)}${won ? '' : ` stuck at ${Math.floor(p.x / 16)},${Math.floor(p.y / 16)} ${s.goal} ${s.done}/${s.need}`}${attempt > 1 ? ` (try ${attempt})` : ''}`);
  if (won) break;
  }
}
times.sort((a, b) => a - b);
if (!all) throw new Error('No matching missions');
(report?console.error:console.log)(`${all - bad}/${all} finished. Step time: median ${times[times.length >> 1].toFixed(3)} ms, p99 ${times[Math.floor(times.length * 0.99)].toFixed(3)} ms, max ${times[times.length - 1].toFixed(2)} ms`);
process.exitCode=bad&&!report?1:0;
