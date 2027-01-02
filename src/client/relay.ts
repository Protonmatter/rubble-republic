import { PORT } from '../net/protocol.ts';

/** An invite must describe an origin another client can use verbatim. */
export function relayAddress(value: string, securePage = false): string {
  const raw = value.trim();
  const parts = /^(?:(wss?|https?):\/\/)?(\[[0-9a-f:.]+\]|[\w.-]+)(?::(\d{1,5}))?\/?$/i.exec(raw);
  if (!parts || raw.length > 200) return '';
  const [, scheme, host, port] = parts;
  const secure = scheme ? /^(https|wss)$/i.test(scheme) : securePage;
  if (securePage && !secure) return '';
  const local = !host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[');
  const suffix = port ? ':' + port : !scheme && local ? ':' + PORT : '';
  try {
    const url = new URL((secure ? 'wss://' : 'ws://') + host + suffix);
    if (!url.hostname || url.port === '0' || !/[\da-z]/i.test(url.hostname)) return '';
    return url.origin;
  } catch { return ''; }
}

/** Keep the room list and the selected address in sync. */
export function validRoomList(value: unknown): value is import('../net/protocol.ts').RoomInfo[] {
  return Array.isArray(value) && value.length <= 60 && value.every(r =>
    r && typeof r.name === 'string' && r.name.length <= 24 &&
    typeof r.code === 'string' && /^[A-Z0-9]{5}$/.test(r.code) &&
    Number.isInteger(r.m) && Number.isInteger(r.n) && r.n >= 0 && r.n <= 4 &&
    (r.viewers === undefined || Number.isInteger(r.viewers)) &&
    (r.v === undefined || Number.isInteger(r.v)));
}
