// On-screen stick and buttons. Positions in, simulation input bits out. Nothing here touches the page.
import { B } from '../sim/state.ts';

export interface TouchButton { bit: number; x: number; y: number; r: number }
export interface TouchLayout { width: number; size: number; home: { x: number; y: number }; buttons: TouchButton[] }
/** The stick in use: its owner, its centre and where the thumb is. */
export interface Stick { id: number; x: number; y: number; tx: number; ty: number }

/** How far outside a button, in CSS pixels, a thumb still presses it. */
const SLACK = 26;

/** Directions for a thumb offset from the centre of a stick of the given size. */
export function stickBits(x: number, y: number, size: number): number {
  if (Math.hypot(x, y) <= size * 0.1) return 0;
  const a = Math.atan2(y, x) / Math.PI;
  let bits = 0;
  if (Math.abs(a) < 0.36) bits |= B.R;
  if (Math.abs(a) > 0.64) bits |= B.L;
  if (a < -0.17 && a > -0.83) bits |= B.U;
  if (a > 0.25 && a < 0.75) bits |= B.D;
  return bits;
}

/** Follows each thumb from the moment it lands. */
export class Thumbs {
  stick: Stick | null = null;
  private held = new Map<number, number>();
  private layout: TouchLayout;
  private measure: () => TouchLayout;
  constructor(measure: () => TouchLayout) {
    this.measure = measure;
    this.layout = { width: 0, size: 0, home: { x: 0, y: 0 }, buttons: [] };
  }

  get bits(): number {
    const s = this.stick;
    let bits = s ? stickBits(s.tx - s.x, s.ty - s.y, this.layout.size) : 0;
    for (const bit of this.held.values()) bits |= bit;
    return bits;
  }

  start(id: number, x: number, y: number): void {
    // The screen may have turned since the last touch. Never measure a stick that has moved.
    if (!this.stick && !this.held.size) this.layout = this.measure();
    const { width, size, home } = this.layout;
    if (x >= width / 2 || this.button(x, y, 0)) this.held.set(id, this.button(x, y, SLACK));
    else if (!this.stick) {
      const on = Math.hypot(x - home.x, y - home.y) <= size / 2;
      this.stick = { id, x: on ? home.x : x, y: on ? home.y : y, tx: x, ty: y };
    }
  }

  move(id: number, x: number, y: number): void {
    const pressed = this.held.get(id);
    if (pressed !== undefined) {
      // A drifting thumb keeps its button until it is squarely on another, so JUMP never slips into DIG.
      const on = this.button(x, y, 0), old = this.layout.buttons.find((b) => b.bit === pressed);
      const near = !!old && Math.hypot(x - old.x, y - old.y) - old.r <= SLACK;
      this.held.set(id, on || (near ? pressed : this.button(x, y, SLACK)));
    }
    const s = this.stick;
    if (s?.id !== id) return;
    s.tx = x;
    s.ty = y;
    // Trail the thumb so it can never slide off the stick.
    const far = Math.hypot(x - s.x, y - s.y), reach = this.layout.size * 0.4;
    if (far > reach) {
      s.x = x - ((x - s.x) * reach) / far;
      s.y = y - ((y - s.y) * reach) / far;
    }
  }

  /** Drops every touch that is no longer on the screen. */
  keep(ids: number[]): void {
    for (const id of this.held.keys()) if (!ids.includes(id)) this.held.delete(id);
    if (this.stick && !ids.includes(this.stick.id)) this.stick = null;
  }

  release(): void { this.keep([]); }

  private button(x: number, y: number, slack: number): number {
    let bit = 0, best = slack;
    for (const b of this.layout.buttons) {
      const gap = Math.hypot(x - b.x, y - b.y) - b.r;
      if (gap <= best) { best = gap; bit = b.bit; }
    }
    return bit;
  }
}
