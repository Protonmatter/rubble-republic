// Room passwords, player names and invite codes never enter server history.
const key = 'rr.relay-history';
export function recentServers(add = ''): string[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    const list = Array.isArray(items) ? items : [];
    if (add) list.unshift(add);
    const safe = [
      ...new Set<string>(
        list.filter((v): v is string => typeof v === 'string' && /^(wss?:\/\/)?[\w.:[\]-]{1,200}$/i.test(v)),
      ),
    ].slice(0, 4);
    if (add) localStorage.setItem(key, JSON.stringify(safe));
    return safe;
  } catch {
    return [];
  }
}
