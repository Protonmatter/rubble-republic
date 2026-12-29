// Debug aid: node tools/bot-trace.ts MISSION FROM_SECOND [frames] [every]. Prints ASCII around the bot.
import { newGame, step, launch } from '../src/sim/step.ts';
import { botInput, newBot } from '../src/bot/bot.ts';
import { HEROES } from '../src/content/heroes.ts';
import { ENEMIES } from '../src/content/enemies.ts';
const [m, from, frames = 4, every = 15] = process.argv.slice(2).map(Number);
const CH = ' drb#XwcH=iosT^~a<>BfODgC';
const s = newGame(11 + m, { diff: 1, lock: false, lives: 60 }, Array.from({ length: m - 1 }, (_, i) => i + 1)), mem = newBot(12);
s.players[0].on = true; s.players[0].start = HEROES[m % 3].id; launch(s, m);
while (s.phase === 'cut') step(s, [botInput(s, 0, mem)]);
const t0 = s.tick;
for (let n = 0; n < from * 60 + frames * every; n++) {
  const i = botInput(s, 0, mem); step(s, [i]);
  const k = n - from * 60; if (k < 0 || k % every) continue;
  const p = s.players[0], cx = Math.floor(p.x / 16), cy = Math.floor((p.y - 1) / 16);
  for (const e of s.ents) if (ENEMIES[e.k].boss) console.log(`   boss ${e.k} ${(e.x / 16).toFixed(1)},${(e.y / 16).toFixed(1)} hp ${e.hp} a${e.a} st${e.st} t${e.t}`);
  if (s.plats[0]) console.log(`   plat ${s.plats.map((q) => `${(q.x / 16).toFixed(0)},${(q.y / 16).toFixed(1)} d${q.dir} w${q.wait}`).join(" ")}`);
  console.log(`t=${((s.tick - t0) / 60).toFixed(2)} pos ${p.x.toFixed(1)},${p.y.toFixed(1)} v ${p.vx.toFixed(2)},${p.vy.toFixed(2)} g=${p.ground} wall=${p.wall} climb=${p.climb} alive=${p.alive} lives=${p.lives} ${p.hero} in=${['L', 'R', 'U', 'D', 'J', 'F', 'S', 'M'].filter((_, b) => i & (1 << b)).join('')} stuck=${mem.stuck} wig=${mem.wig} cell=${cx},${cy} i=${mem.i} next=${mem.path ? Array.from(mem.path.slice(mem.i + 1, mem.i + 5)).map((c) => `${c % s.W},${Math.floor(c / s.W)}`).join(' ') : '-'}`);
  const path = new Set(mem.path ? Array.from(mem.path) : []);
  for (let y = cy - 9; y < cy + 9; y++) { let r = ''; for (let x = cx - 24; x < cx + 24; x++) { const c = y * s.W + x, e = s.ents.find((q) => Math.floor(q.x / 16) === x && Math.floor((q.y - 1) / 16) === y), o = s.props.find((q) => Math.floor(q.x / 16) === x && Math.floor((q.y - 1) / 16) === y), pl = s.plats.some((q) => Math.abs(q.x - x * 16 - 8) < q.w / 2 && Math.floor(q.y / 16) === y); r += x === cx && y === cy ? '@' : x < 0 || x >= s.W || y < 0 || y >= s.H ? '%' : e ? (ENEMIES[e.k].boss ? 'M' : 'E') : o ? 'P' : pl ? '_' : s.t[c] ? CH[s.t[c]] : path.has(c) ? '.' : ' '; } console.log(r); }
}
