import { Px } from './px.ts';
// 128 x 120, facing right. Wheels ride on y=118 throughout the attack cycle.
export function railMachine(id: string, frame: number) {
  const p = new Px(128, 120),
    ink = '#171729',
    steel = '#4e5163',
    cream = '#ffecac',
    red = '#e6422b',
    teal = '#529b83',
    gold = '#eaa234';
  const step = frame & 1,
    hot = frame >= 2;
  const wheel = (x: number, y: number, r: number) => {
    p.ell(x, y, r, r, ink)
      .ell(x, y, r - 2, r - 2, steel, 0.34)
      .ell(x, y, r - 4, r - 4, ink);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + frame * 0.58;
      p.line(x, y, x + Math.round(Math.cos(a) * (r - 3)), y + Math.round(Math.sin(a) * (r - 3)), gold, 2);
    }
    p.ell(x, y, 3, 3, gold, 0.4);
  };
  if (id === 'turnstile') {
    for (const f of [-1, 1]) {
      const x = 64 + f * 20,
        y = 95 + (f === 1 ? step : 1 - step) * 4;
      p.box(x - 8, 89, 16, 24, steel)
        .box(x - 11, 109, 25, 8, teal)
        .box(x - 10, y, 21, 10, teal);
      p.box(58 + f * 29, 65 + step, 15, 27, ink).box(54 + f * 30, 64 - step, 22, 18, teal);
      for (let i = 0; i < 3; i++)
        p.line(55 + f * 30 + i * 6, 80 - step, 59 + f * 30 + i * 6, 72 - step, gold, 3);
    }
    p.box(41, 46 + step, 46, 54, teal)
      .box(47, 51 + step, 36, 17, ink)
      .rect(49, 53 + step, 16, 3, steel)
      .box(69, 54 + step, 12, 7, hot ? cream : red)
      .rect(73, 55 + step, 4, 4, cream)
      .box(43, 42 + step, 42, 6, teal);
    for (const f of [-1, 1])
      p.box(56 + f * 30, 84 - step * 2, 18, 14, steel).rect(59 + f * 30, 86 - step * 2, 11, 3, teal);
    const x = 70,
      y = 81 + step;
    p.ell(x, y, 21, 21, ink)
      .ell(x, y, 18, 18, gold, 0.4)
      .ell(x, y, 14, 14, ink)
      .ell(x, y, 11, 11, hot ? red : steel, 0.34);
    for (let i = 0; i < 3; i++) {
      const a = (2 * i * Math.PI) / 3 + frame * 0.52,
        L = hot ? 37 : 23,
        u = x + Math.round(Math.cos(a) * L),
        v = y + Math.round(Math.sin(a) * L);
      p.line(x, y, u, v, ink, 7)
        .line(x, y, u, v, gold, 4)
        .line(x, y - 1, u, v - 1, cream);
      p.ell(u, v, 3, 3, red);
    }
    p.ell(x, y, 7, 7, gold, 0.42).ell(x, y, 3, 3, ink);
  } else {
    const y = hot ? 57 : 60;
    p.box(12, y + 9, 33, 38, red)
      .box(9, y + 5, 39, 7, steel)
      .box(17, y + 14, 19, 14, ink)
      .rect(19, y + 16, 6, 10, gold)
      .rect(27, y + 16, 6, 10, cream);
    p.box(34, y + 20, 62, 24, red)
      .box(40, y + 7, 12, 15, ink)
      .box(38, y + 5, 16, 5, gold)
      .box(56, y, 14, 24, steel)
      .box(53, y - 3, 20, 7, ink)
      .rect(54, y - 3, 18, 2, gold);
    for (let i = 0; i < 3; i++)
      p.ell(62 - i * 9 + step * 4, y - 9 - i * 6, 7 + i * 2, 5 + i, hot ? '#ffd997' : '#8b8391', 0.25);
    for (let i = 0; i < 5; i++) p.box(36 + i * 10, y + 21, 4, 20, gold);
    p.box(10, 95, 98, 9, steel).rect(10, 96, 95, 3, red);
    for (let i = 0; i < 4; i++) wheel(23 + i * 19, 107, 10);
    p.line(22, 108 + step * 3, 81, 108 - step * 3, cream, 3);
    p.ell(91, y + 24, 20, 22, ink)
      .ell(91, y + 24, 18, 20, red, 0.23)
      .ell(92, y + 24, 15, 16, ink);
    for (let i = 0; i < 3; i++) p.line(76 + i * 10, y + 6, 74 + i * 10, y - 4 + (i === 1 ? -5 : 0), gold, 4);
    p.box(74, y + 4, 27, 6, gold)
      .line(81, y + 16, 92, y + 22, hot ? cream : red, 4)
      .line(106, y + 16, 97, y + 22, hot ? cream : red, 4)
      .box(85, y + 26, 19, 8, gold);
    for (let i = 0; i < 4; i++) p.rect(88 + i * 4, y + 27, 2, 6, ink);
    for (let i = 0; i < 7; i++) p.line(81 + i * 4, 100, 91 + i * 4, 115, i % 2 ? red : gold, 4);
    p.box(85, 113, 33, 4, red).ell(79, 96, 5, 5, cream).ell(109, 96, 5, 5, cream);
  }
  return p.outline();
}
export function railPin(id: string, w: number, h: number) {
  const src = railMachine(id, 0),
    p = new Px(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = Math.floor((i * 116) / w) + 6,
        y = Math.floor((j * 89) / h) + 31;
      const at = (128 * y + x) * 4;
      p.d.set(src.d.subarray(at, at + 4), (j * w + i) * 4);
    }
  return p;
}
