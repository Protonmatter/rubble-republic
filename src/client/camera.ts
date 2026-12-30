import type { State } from '../sim/state.ts';

// Give the shared camera a little hysteresis so two players near its edge
// can turn around without repeatedly switching layouts.
export function splitSlots(s: State, slots: number[], split = false): number[] {
  if (slots.length < 2 || (s.phase !== 'play' && s.phase !== 'hub')) return [];
  const live = slots.map((i) => s.players[i]).filter((p) => p?.on && !p.bot && p.alive && !p.out);
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  return span(live.map((p) => p.x)) > (split ? 770 : 865) || span(live.map((p) => p.y)) > (split ? 340 : 400)
    ? live.map((p) => p.slot)
    : [];
}

/** A half-scale panel has one pixel for every two. An odd origin would leave tile edges between pixels and show seams. */
export const snapOrigin = (v: number, scale: number): number => scale < 1 ? Math.floor(v * scale) / scale : v;

export interface ViewOrigin {slot:number; x:number; y:number}
export function viewOrigins(s:State, views:number[], x:number,y:number):ViewOrigin[]{
  return views.length?views.map(slot=>{
    const p=s.players[slot];
    return {slot,x:p.x+p.face*22,y:p.y-22};
  }):[{slot:-1,x,y}];
}
export function nearestView(event:{x:number;y:number}, origins:ViewOrigin[]):ViewOrigin{
 const d=(p:ViewOrigin)=>(p.x-event.x)**2+(p.y-event.y)**2;
 return origins.reduce((a,b)=>d(a)<=d(b)?a:b);
}
