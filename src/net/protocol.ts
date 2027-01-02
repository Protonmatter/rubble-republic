// Wire format shared by client and server. See RR-0002.
import type { Cmd } from '../sim/step.ts';
export const PROTOCOL = 12;
export const IDLE_MS = 9000, IDLE_SWEEP_MS = 2000;
/** How long a dropped guest keeps trying. The relay frees one stale seat per sweep, so a full crew needs about 15 seconds. */
export const RECOVERY_MS = 30000;
export const PORT = 7777;
export const MAX_SNAP = 4 * 1024 * 1024, MAX_CTRL = 64 * 1024;
export const INPUT = 1;
/** u8 type, u8 slot, u32 first tick, i8 advantage, u8 count, u16 bits[count]. */
export function packInput(slot: number, first: number, adv: number, bits: number[]): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(8 + bits.length * 2), v = new DataView(b.buffer);
  v.setUint8(0, INPUT); v.setUint8(1, slot); v.setUint32(2, first, true); v.setInt8(6, Math.max(-127, Math.min(127, Math.round(adv)))); v.setUint8(7, bits.length);
  bits.forEach((x, i) => v.setUint16(8 + i * 2, x, true));
  return b;
}
export interface InputFrame { slot: number; first: number; adv: number; bits: number[] }
export function readInput(b: Uint8Array): InputFrame | null {
  if (b.length < 10 || b[0] !== INPUT) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint8(7);
  if (n < 1 || n > 128 || b.length !== 8 + n * 2 || v.getUint8(1) > 3) return null;
  const bits: number[] = []; for (let i = 0; i < n; i++) bits.push(v.getUint16(8 + i * 2, true));
  return { slot: v.getUint8(1), first: v.getUint32(2, true), adv: v.getInt8(6), bits };
}
export interface RoomInfo { code: string; name: string; n: number; viewers?:number;v?:number;lock: boolean; m: number }
export interface Ballot {op?:string;ready:boolean;hero:string;m:number;diff:number}
export type ToServer =
  | {t:'promote'} | {t:'share';grid:string} | {t:'uniform';ids:string[];kits?:string}
  | {t:'ballot';pick:Ballot} | {t:'dispatch'} | {t:'remove';slot:number}
  | { t: 'list' }
  | { t: 'create'; v: number; name: string; room: string; pub: boolean; pass: string; tick: number; m: number }
  | { t: 'join'; v: number; name: string; code: string; pass: string; hero: string; hat: number; watch?:boolean }
  | { t: 'snap'; to: number; tick: number; state: string }
  | { t: 'ready' } | { t: 'hash'; tick: number; h: number } | { t: 'cmd'; cmd: Cmd } | { t: 'chat'; m: string } | { t: 'info'; m: number } | { t: 'ping'; c: number } | { t: 'leave' };
export type ToClient =
  | {t:'lobby';picks:(Ballot|null)[];grid?:string}
  | { t: 'rooms'; rooms: RoomInfo[] }
  | { t: 'joined'; code: string; slot: number; host: number; names: string[]; fresh: boolean }
  | { t: 'names'; names: string[]; host: number }
  | { t: 'needsnap'; to: number }
  | { t: 'snap'; tick: number; state: string; log: [number, number, number][]; cmds: [number, Cmd][]; resync: boolean }
  | { t: 'cmd'; tick: number; cmd: Cmd }
  | { t: 'chat'; slot: number; m: string } | { t: 'err'; m: string; reason?: 'full' } | { t: 'pong'; c: number };
/** Keeps printable ASCII, which is all the pixel font can draw. */
export const clean = (s: unknown, n: number): string => String(s ?? '').replace(/[^\x20-\x7e]/g, '').trim().slice(0, n);

/** An intended password must never silently become an open or less restrictive room. */
export function validRoomPassword(value: unknown): boolean {
  return value === undefined || value === '' ||
    (typeof value === 'string' && value.length <= 24 && /^[ -~]+$/.test(value) && value === value.trim());
}
export const PASSWORD_HELP = 'Use up to 24 printable ASCII characters without spaces at either end, or leave the password blank.';
