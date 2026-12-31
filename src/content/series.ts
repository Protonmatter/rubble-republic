// Stable record keys. Classic keeps its pre-expansion finish and saved times.
export const RUSH = [6, 11, 16, 21, 26, 30, 31, 32];
export const circuits = {
  classic: { name: 'Classic', key: 'rush', sites: RUSH },
  dock: { name: 'Docklands', key: 'rush-dock-v1', sites: [36, 40] },
  republic: { name: 'Republic', key: 'rush-republic-v1', sites: [...RUSH, 36, 40] },
  rail: { name: 'Company Line', key: 'rush-rail-v1', sites: [44, 48] },
};
export const rescueRoute = [2, 19, 35];
export const rounds = ['derby', 'relay', 'duo'] as const;
export const eveningKey = 'crew-evening-v1';
export const shockKey = 'aftershocks-v1';
export function following(key: string, id: number) {
  const sites = key === shockKey ? rescueRoute : Object.values(circuits).find((c) => c.key === key)?.sites;
  const index = sites?.indexOf(id) ?? -1;
  return index >= 0 ? (sites![index + 1] ?? 0) : 0;
}
export function intermediate(key: string, id: number, party?: string) {
  return key === eveningKey ? party !== 'duo' : !!following(key, id);
}
