import {choices} from '../sim/specialists.ts';
import { spr } from './assets.ts';
import { biographies, bosses, intel, UNIFORM_CLEARS, wearingNightShift } from './field-guide.ts';
import type { Save } from './ui.ts';
import { HERO, HEROES, MELEE } from '../content/heroes.ts';
import { ENEMIES } from '../content/enemies.ts';
import { WEAPONS } from '../content/weapons.ts';
import { MISSIONS, heroesFor } from '../content/campaign.ts';
import { tier, reserve } from '../sim/tools.ts';

// Only fixed content identifiers are interpolated into the gallery.
export const print = (id: string, size = 80) =>
  `<canvas aria-hidden="true" data-print="${id}" width="${size}" height="${size}"></canvas>`;
export const sprite = (id: string) =>
  `<canvas aria-hidden="true" data-sprite="${id}" width="60" height="60"></canvas>`;
export function paintSprites(root: Element) {
  for (const cv of root.querySelectorAll<HTMLCanvasElement>('canvas[data-sprite]')) {
    const k = cv.dataset.sprite!;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, cv.width, cv.height);
    spr(ctx, k, k.startsWith('pin/') ? 2 : 0, k.startsWith('pin/') ? 4 : 0);
  }
}

export function collected(save: Save, id: string) {
  if (HERO[id]) return heroesFor(save.cleared).includes(id);
  return bosses.some((b) => b.id === id && save.cleared.includes(b.mission));
}
export const collection = (save: Save) => [...HEROES, ...bosses].filter((q) => collected(save, q.id));

export function gallery(save: Save, id: string) {
  const hero = HERO[id],
    boss = ENEMIES[id],
    own = collected(save, id);
  const list = hero ? HEROES : bosses;
  const number = list.findIndex((c) => c.id === id) + 1;
  const mission = hero
    ? MISSIONS.find((m) => m.reward === 'hero:' + id)
    : MISSIONS[bosses[number - 1].mission - 1];
  const count = save.book.mastery[id] ?? 0;
  const name = hero?.name ?? boss.name;
  const tab = (isHero: boolean, label: string) =>
    `<button data-a="tab" data-v="${isHero ? 'heroes' : 'bosses'}" aria-pressed="${isHero === !!hero}">${label}</button>`;
  const label = hero ? hero.title : `Site ${mission!.id} / ${mission!.name}`;
  const profile = hero
    ? `
    <p>${biographies[id]}</p>
    <dl><dt>Gear</dt><dd>${WEAPONS[hero.weapon].name} / ${MELEE[id].name}</dd>
      <dt>${hero.specName}</dt><dd>${hero.specDesc}</dd>
      <dt>${hero.pasName}</dt><dd>${hero.pasDesc}</dd></dl>
    <button data-a="variation" aria-pressed="${!!save.book.variations?.includes(id)}" ${count<3?'disabled':''}>${count<3?'Rank III':save.book.variations?.includes(id)?'Equipped':'Equip'} · ${choices[id]}</button>
    <small>Rank ${tier(count)}/5 · Reserve at III · ${reserve(id).toUpperCase()}</small>`
    : `<p>${intel[id]}</p><dl>${boss.attacks!.map((cycle, n) => `<dt>Phase ${n + 1}</dt><dd>${cycle.join(' / ')} <button class="tiny" data-a="rehearse" data-v="${mission!.id}/${n}">Practice</button></dd>`).join('')}</dl>`;
  return `<section class="wide roster">
    <header><h1>Field guide</h1>${tab(true, 'Crew')}${tab(false, 'Boss intel')}
      <button data-a="gallery" title="Collected posters">Prints ${collection(save).length}/31</button></header>
    <div class="dossier">
      <article style="--accent:${hero?.color ?? '#ff694e'}">
        ${print(id, 384)}
        <div><strong>${name}</strong><small>${label}</small></div>
      </article>
      <div class="file">
        <div class="proof"><canvas width="144" height="120" id="audition" aria-label="${name} in action"></canvas>
          <div><small>${hero ? 'CREW' : 'BOSS'} / ${String(number).padStart(2, '0')}</small>
          <h2>“${hero?.quote ?? boss.intro}”</h2></div></div>
        ${profile}
      </div>
    </div>
    <div class="roster-list">${list
      .map((q) => {
        const title = HERO[q.id]?.name ?? ENEMIES[q.id].name,
          locked = !collected(save, q.id);
        return `<button data-a="view-kit" data-v="${q.id}" aria-pressed="${id === q.id}" title="${title}" aria-label="${title}${locked ? ' (locked)' : ''}" class="${id === q.id ? 'hot' : ''} ${locked ? 'locked' : ''}">${print(q.id, 112)}</button>`;
      })
      .join('')}</div>
    <footer>
      ${
        !own
          ? `<p>Clear ${mission!.id}. ${mission!.name}</p>`
          : hero
            ? `<button class="hot" data-a="choose-kit">Deploy as ${name}</button>${
                count >= UNIFORM_CLEARS
                  ? `<button data-a="uniform" aria-pressed="${wearingNightShift(save.book, id)}">Night shift · ${wearingNightShift(save.book, id) ? 'On' : 'Off'}</button>`
                  : `<small>Night shift · ${count}/${UNIFORM_CLEARS} clears</small>`
              }`
            : '<button data-a="gallery">View print</button>'
      }
      <button class="quiet" data-a="back">Back</button>
    </footer>
  </section>`;
}

export function poster(save: Save, id: string) {
  const list = collection(save),
    i = Math.max(
      0,
      list.findIndex((q) => q.id === id),
    );
  const key = list[i].id,
    h = HERO[key],
    e = ENEMIES[key];
  const flip = (step: number, label: string) =>
    `<button data-a="turn" data-v="${list[(i + step + list.length) % list.length].id}">${label}</button>`;
  return `<section class="album">
    <header><h2>Union print shop</h2><span>${i + 1} / ${list.length}</span></header>
    ${print(key, 512)}<h1>${h?.name ?? e.name}</h1><p>${h?.title ?? e.intro}</p>
    <footer>${flip(-1, 'Previous')}${flip(1, 'Next')}<button class="quiet" data-a="back">Back</button></footer>
  </section>`;
}

export function audition(cv: HTMLCanvasElement, save: Save, id: string, frame: number) {
  const c = cv.getContext('2d')!,
    hero = HERO[id];
  const t = save.opt.reduced ? 0 : frame % 144;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 144, 120);
  if (!hero) {
    spr(c, 'b/' + id + '/' + ((t > 78 ? 2 : 0) + ((t >> 3) & 1)), 8, 0);
    return;
  }
  const pose = t < 12 ? 0 : t < 62 ? 2 + ((t >> 2) % 6) : t >= 119 ? 13 : 1;
  const skin = wearingNightShift(save.book, id) ? 'night' : 'h';
  c.save();
  c.translate(8, 15);
  c.scale(3, 3);
  spr(c, skin + '/' + id + '/' + pose, 2, 1);
  if (pose !== 13) spr(c, 'w/' + hero.weapon, 12 - (pose === 1 && t % 14 < 4 ? 2 : 0), 16);
  c.restore();
}
