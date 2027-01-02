// Keyboard, gamepads and touch, all reduced to the simulation's input bits.
import { B } from '../sim/state.ts';
import { Thumbs } from './touch.ts';
export type Device = { kind: 'solo' } | { kind: 'keyboard' } | { kind: 'left' } | { kind: 'right' } | { kind: 'pad'; i: number } | { kind: 'touch' };
export const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'fire', 'spec', 'melee', 'taunt','reserve','order'] as const;
export type Action = (typeof ACTIONS)[number];
const BIT: Record<Action, number> = { left: B.L, right: B.R, up: B.U, down: B.D, jump: B.JUMP, fire: B.FIRE, spec: B.SPEC, melee: B.MELEE, taunt: B.TAUNT,reserve:B.RESERVE,order:B.ORDER };
export type Binds = Record<Action, string[]>;
export const DEFAULT_BINDS: Binds = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], jump: ['Space', 'KeyZ'], fire: ['KeyJ', 'KeyX'], spec: ['KeyK', 'KeyC'], melee: ['KeyL', 'KeyV'], taunt: ['KeyT'], reserve:['KeyR'],order:['KeyQ'] };
const LEFT: Binds = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], jump: ['Space'], fire: ['KeyF'], spec: ['KeyG'], melee: ['KeyH'], taunt: ['KeyT'], reserve:['KeyR'],order:['KeyQ'] };
const RIGHT: Binds = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], jump: ['Enter', 'Numpad0'], fire: ['Quote', 'Numpad1'], spec: ['Semicolon', 'Numpad2'], melee: ['KeyL', 'Numpad3'], taunt: ['Slash'],reserve:['Period'],order:['Comma'] };
export function prompts(kind:Device['kind'], binds:Binds) {
  if(kind==='pad') return {belt:'LB',reserve:'LT',order:'LS',move:'Stick',jump:'A',fire:'X / RT',spec:'Y / RB',melee:'B',up:'Stick up',skip:'Back'};
  if(kind==='touch') return {belt:'!',reserve:'ALT',order:'PING',move:'Stick',jump:'JUMP',fire:'FIRE',spec:'SPEC',melee:'DIG',up:'Stick up',skip:'SKIP'};
  const b=kind==='left'?LEFT:kind==='right'?RIGHT:binds;
  const label=(a:Action)=>(b[a][0]||'Unbound').replace(/^Key|^Digit|^Arrow/,'');
  return {belt:label('taunt'),reserve:label('reserve'),order:label('order'),move:label('left')+' / '+label('right'),jump:label('jump'),fire:label('fire'),spec:label('spec'),melee:label('melee'),up:label('up'),skip:'Tab'};
}
export type Prompts = ReturnType<typeof prompts>;
// Browser indices can have gaps. Poll once per frame, including menus.
// A blocked Gamepad API must still allow touch and keyboard play.
export function connectedPads(): Gamepad[] {
  try {
    return Array.from(navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g && g.connected !== false);
  } catch { return []; }
}
export function primaryPad(pads: Gamepad[], devices: Device[], current = -1): number {
  if (devices[0]?.kind !== 'solo') return -1;
  const free = (g: Gamepad) => !devices.some(d => d.kind === 'pad' && d.i === g.index);
  // A replacement for another seat can appear at a lower index than the current P1.
  if (pads.some(g => g.index === current && free(g))) return current;
  return pads.find(free)?.index ?? -1;
}
export class Input {
  private connected: Gamepad[] = [];
  primary = -1;
  poll(devices: Device[]): void {
    this.connected = connectedPads();
    this.primary = primaryPad(this.connected, devices, this.primary);
    for (const index of this.padPrev.keys())
      if (!this.connected.some(g => g.index === index)) this.padPrev.delete(index);
  }
  hasPad(index: number): boolean { return this.connected.some(g => g.index === index); }
  menuInput(): number { return this.pad(this.connected[0]?.index ?? -1); }
  active: Device['kind'] = 'solo';
  private thumbs: Thumbs | null = null; private showStick: () => void = () => {};
  labels(d:Device) { return prompts(d.kind==='solo'?this.active:d.kind,this.binds); }
  down = new Set<string>(); private hit = new Set<string>(); binds: Binds; touchBits = 0; touchSeen = false; private padPrev = new Map<number, number>(); onPause: () => void = () => {}; onKey: ((code: string) => void) | null = null; enabled = true;
  constructor(b: Binds) {
    this.binds = b;
    addEventListener('keydown', (e) => { const el = e.target as HTMLElement; if (el?.tagName === 'INPUT'||el?.tagName==='SELECT') { if (e.code === 'Escape') el.blur(); return; } if (this.onKey) { e.preventDefault(); this.onKey(e.code); return; } if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) this.onPause(); return; } if (!this.enabled) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Quote', 'Slash', 'Enter'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.release());
    addEventListener('touchstart', () => { this.touchSeen = true; this.active = 'touch'; }, { passive: true });
  }
  private keys(b: Binds): number { let v = 0; for (const a of ACTIONS) for (const k of b[a]) if (this.down.has(k) || this.hit.has(k)) v |= BIT[a]; if (this.down.has('Tab') || this.hit.has('Tab')) v |= B.SKIP; return v; }
  pad(i: number): number {
    const g = this.connected.find(g => g.index === i); if (!g) return 0; const b = (n: number) => !!g.buttons[n]?.pressed, x = g.axes[0] ?? 0, y = g.axes[1] ?? 0; let v = 0;
    if (x < -0.35 || b(14)) v |= B.L; if (x > 0.35 || b(15)) v |= B.R; if (y < -0.5 || b(12)) v |= B.U; if (y > 0.5 || b(13)) v |= B.D; if (b(0)) v |= B.JUMP; if (b(2) || b(7)) v |= B.FIRE; if (b(3) || b(5)) v |= B.SPEC; if (b(1)) v |= B.MELEE; if (b(4)) v |= B.TAUNT; if(b(6))v|=B.RESERVE;if(b(10))v|=B.ORDER;if (b(8)) v |= B.SKIP; return v;
  }
  private tap = 0;
  private get touchInput() { return this.touchBits | this.tap; }
  read(d: Device): number { if (!this.enabled) return 0; switch (d.kind) { case 'solo': {
    const pad=this.pad(this.primary), keys=this.keys(this.binds);
    if(pad) this.active='pad'; else if(keys) this.active='solo'; else if(this.touchInput) this.active='touch';
    return keys|pad|this.touchInput;
  } case 'keyboard': return this.keys(this.binds) | this.touchInput; case 'left': return this.keys(LEFT) | this.touchInput; case 'right': return this.keys(RIGHT); case 'pad': return this.pad(d.i); case 'touch': return this.touchInput; } }
  /** Call once per simulation step after reading, so quick taps are never lost. */
  consume(): void { this.hit.clear(); this.tap = 0; }
  /** Pads whose Start button was just pressed. */
  starts(): number[] { const o: number[] = []; for (const g of this.connected) { const v = g.buttons[9]?.pressed ? 1 : 0; if (v && !this.padPrev.get(g.index)) o.push(g.index); this.padPrev.set(g.index, v); } return o; }
  pads(): number { return this.connected.length; }
  rumble(i: number, v: number): void { const g = this.connected.find(g => g.index === i) as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | undefined; if (v > 0.12) void g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90, strongMagnitude: Math.min(1, v), weakMagnitude: Math.min(1, v * 0.7) }).catch(() => undefined); }
  /** Lets go of every key and thumb, for when play stops under them. */
  release(): void { this.down.clear(); this.consume(); this.thumbs?.release(); this.touchBits = 0; this.showStick(); }
  /** Builds the on-screen stick and buttons. The whole layer takes touches, so none can scroll or zoom the page. */
  mountTouch(root: HTMLElement): void {
    root.innerHTML = '<div class="stick"><i></i></div><div class="pads"><b data-b="reserve">ALT</b><b data-b="order">PING</b><b data-b="taunt">!</b><b data-b="spec">SPEC</b><b data-b="melee">DIG</b><b data-b="jump">JUMP</b><b data-b="fire">FIRE</b></div><b class="tskip">SKIP</b>';
    const stick = root.querySelector('.stick') as HTMLElement, nub = stick.querySelector('i')!, skip = root.querySelector('.tskip');
    const circle = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
    const thumbs = this.thumbs = new Thumbs(() => {
      const home = circle(stick);
      return { width: innerWidth, size: home.r * 2, home, buttons: [...root.querySelectorAll<HTMLElement>('.pads b')].map((el) => ({ bit: BIT[el.dataset.b as Action], ...circle(el) })) };
    });
    let home = { x: 0, y: 0, r: 0 }, skipping = 0;
    this.showStick = () => {
      const s = thumbs.stick;
      if (!s) { stick.style.transform = nub.style.transform = ''; return; }
      const x = s.tx - s.x, y = s.ty - s.y, k = Math.min(1, (home.r * 0.68) / Math.max(1, Math.hypot(x, y)));
      stick.style.transform = `translate(${s.x - home.x}px, ${s.y - home.y}px)`;
      nub.style.transform = `translate(${x * k}px, ${y * k}px)`;
    };
    const sum = () => { this.touchBits = thumbs.bits | skipping; this.showStick(); };
    const on = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      thumbs.keep([...e.touches].map((t) => t.identifier));
      for (const t of e.changedTouches) {
        if (e.type === 'touchmove') thumbs.move(t.identifier, t.clientX, t.clientY);
        else if (e.type === 'touchstart') {
          if (t.target === skip) { skipping = B.SKIP; setTimeout(() => { skipping = 0; sum(); }, 120); continue; }
          if (!thumbs.stick) home = circle(stick);
          thumbs.start(t.identifier, t.clientX, t.clientY);
        }
      }
      sum();
      // A fast tap can begin and end between two simulation ticks. Latch actions only.
      if (e.type === 'touchstart') this.tap |= this.touchBits & ~(B.L | B.R | B.U | B.D);
      if (e.type === 'touchcancel') this.tap = 0;
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) root.addEventListener(type, on, { passive: false });
    // iPhones report a pinch separately and ignore the viewport's zoom setting.
    addEventListener('gesturestart', (e) => { if (root.classList.contains('on')) e.preventDefault(); }, { passive: false });
  }
}
