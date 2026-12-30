import { MOD } from '../content/break.ts';
import { spawnEnemy } from './enemies.ts';
import { emit, type State } from './state.ts';
import { TS } from './math.ts';
import { maxSpec } from './combat.ts';
function runner(s: State) {
  const team = s.players.filter((p) => p.on && !p.out && (p.alive || p.lives > 0));
  // A roster change can affect the next pickup, never a leg in progress.
  return team.find((p) => p.baton && p.alive) ?? team[s.done % team.length];
}
export function stepEvent(s: State) {
  const flags = s.job?.flags ?? 0,
    id = s.job?.party;
  for (const p of s.players)
    if (p.on && p.alive && !p.out) {
      if (flags & MOD.ammo) p.spec = maxSpec(p);
      if (flags & MOD.roulette && s.time % 480 === 1 && !p.mech) {
        p.gun = ['chain', 'frost', 'laser', 'bazooka', 'buzz', 'acid'][
          (Math.floor(s.time / 480) + s.mission + p.slot) % 6
        ];
        p.ammo = 150;
        emit(s, 'get', p.x, p.y - 24, { s: p.gun.toUpperCase() });
      }
    }
  if (!id) return;
  const team = s.players.filter((p) => p.on),
    live = team.filter((p) => p.alive && !p.out);
  if (id === 'king' && s.timer <= 3600) {
    const on = live.filter((p) => p.x >= 28 * TS && p.x < 40 * TS && p.y >= 22 * TS);
    if (on.length === 1) on[0].points++;
  }
  if ((id === 'derby' || id === 'king') && s.timer >= 3600 && live.length) {
    for (const p of live) p.out = true;
    s.outT = 1;
  }
  if (id === 'relay' && s.done < 4) {
    const p = runner(s);
    for (const q of s.players) if (q !== p || !q.alive) q.baton = false;
    if (!p?.alive) return;
    const source = s.done % 2 ? 57 : 8;
    if (!p.baton && Math.abs(p.x - (source * TS + 8)) < 28) {
      p.baton = true;
      emit(s, 'get', p.x, p.y - 20, { s: 'GO!' });
    }
    if (p.baton && Math.abs(p.x - ((65 - source) * TS + 8)) < 24) {
      p.baton = false;
      s.done++;
      p.points++;
      emit(s, 'get', p.x, p.y - 18, { s: 'LEG ' + s.done });
    }
  }
  if (id === 'siege' && s.timer % 300 === 1) {
    const wave = Math.floor(s.timer / 300) + 1;
    for (let j = 0; j < Math.min(9, 2 + (wave >> 2)) && s.ents.length < 26; j++) {
      const e = spawnEnemy(
        s,
        ['miner', 'rigger', 'skimmer', 'surveyor', 'scrapper'][(wave + j) % 5],
        (j % 2 ? 60 : 8) * TS,
        19 * TS,
        1,
      );
      e.al = 999;
      e.lost = -100000;
    }
    emit(s, 'wave', s.sx, s.sy, { k: wave });
  }
}
export function standings(s: State): string {
  if (s.job?.party === 'relay' && s.done < 4) {
    const p = runner(s);
    return (
      'P' +
      ((p?.slot ?? 0) + 1) +
      (p?.baton ? ' RUN ' : ' PICK UP ') +
      (!!(s.done % 2) === !!p?.baton ? 'LEFT' : 'RIGHT') +
      ' / ' +
      s.done +
      ' OF 4'
    );
  }
  if (s.job?.party === 'siege') return 'WAVE ' + Math.ceil(s.timer / 300) + ' / ' + Math.floor(s.timer / 60) + 's';
  return s.players
    .filter((p) => p.on)
    .map((p) => 'P' + (p.slot + 1) + ' ' + (s.job?.party === 'duo' ? p.score : p.points))
    .join('   ');
}
