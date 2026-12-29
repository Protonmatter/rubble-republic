// Shared test fixture.
import { newGame } from '../src/sim/step.ts';
import { MATS, T } from '../src/sim/tiles.ts';
import type { State } from '../src/sim/state.ts';
/** An empty 40 by 30 arena with a bedrock floor at row 25 and one player. */
export function arena(): State {
  const s = newGame(3); s.phase = 'play'; s.mission = 1; s.goal = 'none'; s.W = 40; s.H = 30; s.t = new Uint8Array(1200); s.hp = new Uint8Array(1200); s.bg = new Uint8Array(1200); s.ents = []; s.props = []; s.plats = []; s.waves = [];
  for (let y = 25; y < 30; y++) for (let x = 0; x < 40; x++) set(s, x, y, T.BEDROCK);
  const p = s.players[0]; p.on = true; p.alive = true; p.lives = 3; p.x = 100; p.y = 400; s.cpx = 100; s.cpy = 400; return s;
}
export const set = (s: State, x: number, y: number, k: number): void => { s.t[y * s.W + x] = k; s.hp[y * s.W + x] = MATS[k].hp; };
