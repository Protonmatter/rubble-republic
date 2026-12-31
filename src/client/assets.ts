// Loads the atlas and backdrops, from files or from data embedded by the single-file build.
import { plates, portraits } from './field-guide.ts';
import { glyphCols } from './font.ts';
export type Img = HTMLImageElement | HTMLCanvasElement;
declare global { interface Window { RR_ASSETS?: Record<string, string>; rr?: { host(port: number): Promise<{ port: number; lan: string[] }>; stop(): Promise<void>; quit(): void; fullscreen(on: boolean): void; platform: string } } }
let atlas: HTMLImageElement, idx: Record<string, [number, number, number, number]> = {};
const prints = new Map<string, HTMLImageElement | ImageBitmap>();
const miniatures = new Map<string, HTMLCanvasElement>();
const bgs = new Map<string, HTMLImageElement>(), tints = new Map<string, HTMLCanvasElement>();
const url = (n: string): string => window.RR_ASSETS?.[n] ?? `assets/${n}`;
const img = (n: string): Promise<HTMLImageElement> => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Missing asset ${n}`)); i.src = url(n); });
export async function loadAssets(progress: (p: number) => void): Promise<void> {
  miniatures.clear();
  const sheets = [...plates.map((_,i) => 'sheet'+i), 'land0','land1'];
  const biomes = ['jungle', 'city', 'desert', 'ice', 'bio', 'hq', 'hub']; let n = 0; const total = biomes.length * 4 + 2 + sheets.length, tick = () => progress(++n / total);
  const inline = window.RR_ASSETS?.['atlas.json']; idx = inline ? JSON.parse(atob(inline.split(',')[1])) : await (await fetch(url('atlas.json'))).json(); tick(); atlas = await img('atlas.png'); tick();
  await Promise.all([...sheets.map(async name => { const art = await img(name + '.webp');
    // Decode the district backdrops now. A first draw during the briefing would stall play on slow machines.
    prints.set(name, name.startsWith('land') ? await createImageBitmap(art) : art); tick(); }), ...biomes.flatMap((b) => [0, 1, 2, 3].map(async (l) => { bgs.set(`${b}${l}`, await img(`bg-${b}-${l}.png`)); tick(); }))]);
}
export const bg = (b: string, l: number): HTMLImageElement | undefined => bgs.get(`${b}${l}`);
export const size = (n: string): [number, number] => { const r = idx[n]; return r ? [r[2], r[3]] : [0, 0]; };
export const hasSprite = (n: string): boolean => n in idx;
type Ctx = CanvasRenderingContext2D;
/** Draws a sprite with its top left at x, y. */
export function spr(c: Ctx, n: string, x: number, y: number, flip = false): void {
  if(n==='w/seam'||n==='w/foam'||n==='w/flare'){
    const base=n==='w/seam'?'buzz':n==='w/foam'?'frost':'well';
    spr(c,'w/'+base,x,y,flip);c.save();c.fillStyle=n==='w/seam'?'#fc6':n==='w/foam'?'#69efdb':'#ff6960';c.fillRect(x+8,y+4,9,3);c.restore();return
  }
  const r = idx[n]; if (!r) return;
  if (!flip) { c.drawImage(atlas, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]); return; }
  c.save(); c.translate(Math.round(x) + r[2], Math.round(y)); c.scale(-1, 1); c.drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.restore();
}
export function sprAt(c: Ctx, n: string, x: number, y: number, ang: number, sx = 1, sy = 1): void { const r = idx[n]; if (!r) return; c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(ang); c.scale(sx, sy); c.drawImage(atlas, r[0], r[1], r[2], r[3], -r[2] / 2, -r[3] / 2, r[2], r[3]); c.restore(); }
/** Anchored at the feet, with squash and stretch. */
export function sprFeet(c: Ctx, n: string, x: number, y: number, flip: boolean, sx: number, sy: number, ang = 0): void { const r = idx[n]; if (!r) return; c.save(); c.translate(Math.round(x), Math.round(y)); if (ang) c.rotate(ang); c.scale(flip ? -sx : sx, sy); c.drawImage(atlas, r[0], r[1], r[2], r[3], -r[2] / 2, -r[3], r[2], r[3]); c.restore(); }
/** One region of a sprite, spun about its own centre. */
export function sprPart(c: Ctx, n: string, q: readonly [number, number, number, number], x: number, y: number, ang: number, flip: boolean): void { const r = idx[n]; if (!r) return; c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(ang); if (flip) c.scale(-1, 1); c.drawImage(atlas, r[0] + q[0], r[1] + q[1], q[2], q[3], -q[2] / 2, -q[3] / 2, q[2], q[3]); c.restore(); }
/** Solid colour silhouette, for hit flashes and freezing. */
export function sprTint(c: Ctx, n: string, color: string, x: number, y: number, flip: boolean, a: number): void {
  const k = n + color; let t = tints.get(k); const r = idx[n]; if (!r) return;
  if (!t) { t = document.createElement('canvas'); t.width = r[2]; t.height = r[3]; const q = t.getContext('2d')!; q.drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, r[2], r[3]); tints.set(k, t); if (tints.size > 500) tints.delete(tints.keys().next().value!); }
  c.globalAlpha = a; if (flip) { c.save(); c.translate(Math.round(x) + r[2], Math.round(y)); c.scale(-1, 1); c.drawImage(t, 0, 0); c.restore(); } else c.drawImage(t, Math.round(x), Math.round(y)); c.globalAlpha = 1;
}
const fonts = new Map<string, HTMLCanvasElement>();
/** Bitmap text. align: 0 left, 0.5 centre, 1 right. */
export function text(c: Ctx, s: string, x: number, y: number, color = '#fff3e0', z = 1, align = 0, shadow = '#17111f'): void {
  let f = fonts.get(color); if (!f) { f = document.createElement('canvas'); f.width = 95 * 6; f.height = 8; const q = f.getContext('2d')!; q.fillStyle = color; for (let i = 0; i < 95; i++) glyphCols(i).forEach((g, k) => { for (let b = 0; b < 7; b++) if (g & (1 << b)) q.fillRect(i * 6 + k, b, 1, 1); }); fonts.set(color, f); }
  x = Math.round(x - s.length * 6 * z * align); y = Math.round(y);
  if (shadow) { text(c, s, x + z, y + z, shadow, z, 0, ''); }
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i) - 32; if (k > 0 && k < 95) c.drawImage(f, k * 6, 0, 6, 8, x + i * 6 * z, y, 6 * z, 8 * z); }
}
export function wrap(s: string, n: number): string[] { const o: string[] = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).trim().length > n) { o.push(l); l = w; } else l = (l + ' ' + w).trim(); } if (l) o.push(l); return o; }

// High resolution art is kept separate from the nearest-neighbour gameplay atlas.
// Inset the sampling window so linear filtering cannot pull in an adjacent cell.
export function printArt(c:Ctx,id:string,x:number,y:number,w:number,h=w) {
  const i=portraits.get(id);
  const landscape=id.startsWith('region/');
  const tile=landscape?Number(id.slice(7)):i;
  if(tile===undefined) return false;
  const rail=!landscape&&tile>=30;
  const cols=landscape?1:rail?2:3, rows=landscape?4:rail?1:2;
  const source=prints.get(rail?'sheet5':(landscape?'land':'sheet')+Math.floor(tile/(cols*rows)));
  if(!source) return false;
  const sw=source.width/cols, sh=source.height/rows;
  const sx=(tile%cols)*sw+4, sy=(Math.floor(tile/cols)%rows)*sh+4;
  // The HUD reuses the same small faces every frame, even in split screen.
  if (!landscape && w===h && w<=60) {
    const key=id+'/'+w;
    let face=miniatures.get(key);
    if (!face) {
      face=document.createElement('canvas');
      face.width=face.height=w;
      const ctx=face.getContext('2d')!;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(source,sx,sy,sw-8,sh-8,0,0,w,h);
      miniatures.set(key,face);
    }
    c.drawImage(face,x,y);
    return true;
  }
  c.save();
  c.imageSmoothingEnabled=true;
  c.drawImage(source,sx,sy,sw-8,sh-8,x,y,w,h);
  c.restore();
  return true;
}

export function paintPrints(root:Element) {
  for(const cv of root.querySelectorAll<HTMLCanvasElement>('canvas[data-print]')){
    const c=cv.getContext('2d')!;
    printArt(c,cv.dataset.print!,0,0,cv.width,cv.height);
  }
}
