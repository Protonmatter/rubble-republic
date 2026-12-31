// Keyboard, gamepads and touch, all reduced to the simulation's input bits.
import { B } from '../sim/state.ts';
export type Device = { kind: 'solo' } | { kind: 'left' } | { kind: 'right' } | { kind: 'pad'; i: number } | { kind: 'touch' };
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
export class Input {
  active: Device['kind'] = 'solo';
  labels(d:Device) { return prompts(d.kind==='solo'?this.active:d.kind,this.binds); }
  down = new Set<string>(); private hit = new Set<string>(); binds: Binds; touchBits = 0; touchSeen = false; private padPrev = new Map<number, number>(); onPause: () => void = () => {}; onKey: ((code: string) => void) | null = null; enabled = true;
  constructor(b: Binds) {
    this.binds = b;
    addEventListener('keydown', (e) => { const el = e.target as HTMLElement; if (el?.tagName === 'INPUT'||el?.tagName==='SELECT') { if (e.code === 'Escape') el.blur(); return; } if (this.onKey) { e.preventDefault(); this.onKey(e.code); return; } if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) this.onPause(); return; } if (!this.enabled) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Quote', 'Slash', 'Enter'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.touchBits = 0; });
    addEventListener('touchstart', () => { this.touchSeen = true; this.active = 'touch'; }, { passive: true });
  }
  private keys(b: Binds): number { let v = 0; for (const a of ACTIONS) for (const k of b[a]) if (this.down.has(k) || this.hit.has(k)) v |= BIT[a]; if (this.down.has('Tab') || this.hit.has('Tab')) v |= B.SKIP; return v; }
  pad(i: number): number {
    const g = navigator.getGamepads?.()[i]; if (!g) return 0; const b = (n: number) => !!g.buttons[n]?.pressed, x = g.axes[0] ?? 0, y = g.axes[1] ?? 0; let v = 0;
    if (x < -0.35 || b(14)) v |= B.L; if (x > 0.35 || b(15)) v |= B.R; if (y < -0.5 || b(12)) v |= B.U; if (y > 0.5 || b(13)) v |= B.D; if (b(0)) v |= B.JUMP; if (b(2) || b(7)) v |= B.FIRE; if (b(3) || b(5)) v |= B.SPEC; if (b(1)) v |= B.MELEE; if (b(4)) v |= B.TAUNT; if(b(6))v|=B.RESERVE;if(b(10))v|=B.ORDER;if (b(8)) v |= B.SKIP; return v;
  }
  read(d: Device): number { if (!this.enabled) return 0; switch (d.kind) { case 'solo': {
    const pad=this.pad(0), keys=this.keys(this.binds);
    if(pad) this.active='pad'; else if(keys) this.active='solo'; else if(this.touchBits) this.active='touch';
    return keys|pad|this.touchBits;
  } case 'left': return this.keys(LEFT) | this.touchBits; case 'right': return this.keys(RIGHT); case 'pad': return this.pad(d.i); case 'touch': return this.touchBits; } }
  /** Call once per simulation step after reading, so quick taps are never lost. */
  consume(): void { this.hit.clear(); }
  /** Pads whose Start button was just pressed. */
  starts(): number[] { const o: number[] = []; for (const g of navigator.getGamepads?.() ?? []) { if (!g) continue; const v = g.buttons[9]?.pressed ? 1 : 0; if (v && !this.padPrev.get(g.index)) o.push(g.index); this.padPrev.set(g.index, v); } return o; }
  pads(): number { let n = 0; for (const g of navigator.getGamepads?.() ?? []) if (g) n++; return n; }
  rumble(i: number, v: number): void { const g = navigator.getGamepads?.()[i] as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | null; if (v > 0.12) void g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90, strongMagnitude: Math.min(1, v), weakMagnitude: Math.min(1, v * 0.7) }).catch(() => undefined); }
  /** Builds the on-screen stick and buttons. */
  mountTouch(root: HTMLElement): void {
    root.innerHTML = '<div class="stick"><i></i></div><div class="pads"><b data-b="reserve">ALT</b><b data-b="order">PING</b><b data-b="taunt">!</b><b data-b="spec">SPEC</b><b data-b="melee">DIG</b><b data-b="jump">JUMP</b><b data-b="fire">FIRE</b></div><b class="tskip">SKIP</b>';
    const st = root.querySelector('.stick') as HTMLElement, nub = st.querySelector('i')!; let id = -1, dir = 0; const held = new Map<number, number>(); const sum = () => { let v = dir; for (const b of held.values()) v |= b; this.touchBits = v; };
    const move = (t: Touch) => { const r = st.getBoundingClientRect(), x = t.clientX - r.left - r.width / 2, y = t.clientY - r.top - r.height / 2, q = Math.hypot(x, y), m = r.width * 0.34; dir = 0; if (q > r.width * 0.1) { const a = Math.atan2(y, x) / Math.PI; if (Math.abs(a) < 0.36) dir |= B.R; if (Math.abs(a) > 0.64) dir |= B.L; if (a < -0.17 && a > -0.83) dir |= B.U; if (a > 0.25 && a < 0.75) dir |= B.D; } const k = Math.min(1, m / Math.max(1, q)); nub.style.transform = `translate(${x * k}px, ${y * k}px)`; sum(); };
    st.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; move(t); }, { passive: false }); st.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) move(t); }, { passive: false }); const end = (e: TouchEvent) => { for (const t of e.changedTouches) if (t.identifier === id) { id = -1; dir = 0; nub.style.transform = ''; sum(); } }; st.addEventListener('touchend', end); st.addEventListener('touchcancel', end);
    const box = root.querySelector('.pads') as HTMLElement, find = (t: Touch): number => { const el = document.elementFromPoint(t.clientX, t.clientY) as HTMLElement | null, a = el?.dataset?.b as Action | undefined; return a ? BIT[a] : 0; }; const on = (e: TouchEvent) => { e.preventDefault(); for (const t of e.changedTouches) held.set(t.identifier, find(t)); sum(); }; box.addEventListener('touchstart', on, { passive: false }); box.addEventListener('touchmove', on, { passive: false }); const off = (e: TouchEvent) => { for (const t of e.changedTouches) held.delete(t.identifier); sum(); }; box.addEventListener('touchend', off); box.addEventListener('touchcancel', off);
    const sk = root.querySelector('.tskip')!; sk.addEventListener('touchstart', (e) => { e.preventDefault(); held.set(-9, B.SKIP); sum(); setTimeout(() => { held.delete(-9); sum(); }, 120); }, { passive: false });
  }
}
