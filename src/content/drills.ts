import { Builder } from '../sim/builder.ts';
import { T } from '../sim/tiles.ts';
import { emit, type State } from '../sim/state.ts';
import type { Job } from './operations.ts';

export const drills = ['Tools', 'Clinic', 'Canteen'];
export function drill(index: number, hero = ''): Job {
  return {
    mode: 'practice',
    key: 'practice-' + drills[index].toLowerCase(),
    mission: 1,
    name: drills[index] + ' / Training',
    brief: [
      'Tip the marked span or winch the hanging weight. Retry to rebuild.',
      'Free the two workers. Belt + Jump gives a stranded teammate one life.',
      'Try your kit on the firing line. Retry for a fresh set of crates.',
    ][index],
    hero,
    seed: 46,
    grid: '',
  };
}
export function span(b: Builder) {
  b.rect(20, 15, 1, 9, T.WOOD)
    .rect(20, 13, 3, 2, T.BRICK)
    .prop('counterweight', 16, 24, { h: 32, w: 18 })
    .prop('span', 20, 24)
    .sign(8, 'Cut the striped foot or winch the yellow weight.', 24)
    .prop('cap', 12, 24, { s: 'operator' })
    .rect(25, 18, 7, 1, T.BEDROCK)
    .ladder(31, 17, 24);
  return b;
}
export function training(job: Job) {
  const b = new Builder(58, 32, job.seed);
  b.rect(0, 24, 58, 8, T.BEDROCK).begin(4, 24).end(53, 24);
  b.goal = 'escape';
  if (job.key === 'practice-tools') return span(b);
  if (job.key === 'practice-clinic') {
    b.prop('trainee', 10, 24)
      .cap(15, 24)
      .cap(40, 24)
      .tower(26, 24, 6)
      .sign(7, 'Stand beside a worker to rescue. Jump + belt donates a life.', 24);
  } else {
    b.sign(7, 'Try your special. Retry to restock.', 24)
      .prop('stand', 12, 24, { s: 'mags' })
      .prop('stand', 29, 24, { s: 'ton' })
      .prop('stand', 45, 24, { s: 'sparks' });
    for (let i = 0; i < 3; i++)
      b.crate(16 + i * 11, ['seam', 'foam', 'flare'][i], 24).foe('guard', 23 + i * 11, 24);
  }
  return b;
}
// Both solutions are permanent for the life of this map. The lower floor is indestructible.
export function stepSpan(s: State, restored = 0) {
  const base = s.props.find((o) => o.k === 'span');
  if (!base || s.route) return;
  const lift = s.props.find((o) => o.k === 'counterweight');
  const cut = !s.t[23 * s.W + 20] && !s.props.some((o) => o.k === 'brace' && o.n % s.W === 20);
  if (!cut && !lift?.on && !restored) return;
  s.route = restored || (lift?.on ? 2 : 1);
  if (lift) lift.on = true;
  if (!cut) {
    for (let y = 14; y < 24; y++) {
      const i = s.W * y + 20;
      s.t[i] = s.hp[i] = 0;
    }
  }
  if (s.route === 1)
    for (let i = 0; i < 6; i++) {
      const at = (23 - i) * s.W + 19 + i;
      if (!s.t[at]) {
        s.t[at] = T.PLANK;
        s.hp[at] = 6;
      }
    }
  if (restored) return;
  // Rescued captives leave the map. The service-room worker is optional.
  if (!s.props.some(o => o.k === 'cap' && o.s === 'operator')) s.feats |= 1024;
  emit(s, 'get', base.x, base.y - 32, { s: s.route === 1 ? 'SPAN DOWN / RAMP' : 'BYPASS OPEN' });
}
