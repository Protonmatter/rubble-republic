import { W, H, starter, blueprint, PALETTE } from '../content/break.ts';

const key = 'rr.workshop.v1';
export class Studio {
  grid = starter();
  brush = '1';
  history: string[] = [];
  future: string[] = [];
  warning = '';
  constructor() {
    try {
      const raw = localStorage.getItem(key);
      if (raw && raw.length <= 2048) {
        const data = JSON.parse(raw);
        if (
          data.v === 1 &&
          typeof data.tiles === 'string' &&
          data.tiles.length === W * H &&
          [...data.tiles].every((k) => Object.hasOwn(PALETTE, k))
        )
          this.grid = data.tiles;
      }
    } catch {
      this.warning = 'Session only. Export to keep your site.';
    }
  }
  file() {
    return JSON.stringify({ v: 1, tiles: this.grid });
  }
  private save() {
    try {
      localStorage.setItem(key, this.file());
      this.warning = '';
    } catch {
      this.warning = 'Session only. Export to keep your site.';
    }
  }
  set(next: string) {
    if (next === this.grid) return;
    this.history.push(this.grid);
    if (this.history.length > 80) this.history.shift();
    this.future = [];
    this.grid = next;
    this.save();
  }
  paint(index: number) {
    if (index < 0 || index >= W * H) return;
    const cells = [...this.grid],
      k = this.brush;
    if (k === 'X' || k === 'S') {
      const old = cells.indexOf(k);
      if (old >= 0) cells[old] = '0';
    }
    cells[index] = k;
    this.set(cells.join(''));
  }
  undo(back = true) {
    const last = (back ? this.history : this.future).pop();
    if (!last) return;
    (back ? this.future : this.history).push(this.grid);
    this.grid = last;
    this.save();
  }
  async read(file: File) {
    if (file.size > 2048) throw Error('Blueprint too large');
    const original = this.grid,
      next = blueprint(await file.text());
    if (this.grid !== original) throw Error('Site changed while importing. Try again.');
    this.set(next);
  }
  download() {
    const raw = this.file();
    blueprint(raw);
    const link = document.createElement('a');
    link.download = 'rubble-site.json';
    link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  html() {
    const colors = Object.entries(PALETTE)
      .map(
        ([k, [name, color]]) =>
          `<button type="button" data-a="material" data-v="${k}" aria-pressed="${this.brush === k}" style="border-bottom:4px solid ${color}">${name}</button>`,
      )
      .join('');
    const grid = [...this.grid]
      .map(
        (k, i) =>
          `<button type="button" data-a="tile" data-v="${i}" aria-label="${(i % W) + 1}, ${1 + Math.floor(i / W)} ${PALETTE[k][0]}" style="background:${PALETTE[k][1]}">${k === '0' ? '' : k}</button>`,
      )
      .join('');
    const goals = [...this.grid].filter((k) => k === 'T').length;
    return `<div class="materials">${colors}</div><small class="pan-hint">Swipe to move · Tap to paint</small>
    <div class="site-viewport"><div class="site-grid">${grid}</div></div>
    <p>${this.warning} ${goals ? 'Break ' + goals + (goals === 1 ? ' target' : ' targets') + ' then extract' : 'Reach extraction'} · S and X need a floor and headroom.</p>`;
  }
}
