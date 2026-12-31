// Site IDs are persistent save and network identifiers. Additional chapters never
// enlarge the set of clears required by the original New Game Plus licence.
export const chapters = [
  { id: 'republic', first: 1, last: 40 },
  { id: 'line', first: 41, last: 48 },
] as const;
export const SITE_COUNT = chapters.at(-1)!.last;
export const siteValid = (m: number) =>
  Number.isInteger(m) && chapters.some((c) => m >= c.first && m <= c.last);
export const nextSite = (m: number) => (chapters.some((c) => m >= c.first && m < c.last) ? m + 1 : 0);
export const plusReady = (cleared: number[]) =>
  Array.from({ length: chapters[0].last }, (_, i) => i + 1).every((m) => cleared.includes(m));
export const wings = [
  [1, 6],
  [7, 11],
  [12, 16],
  [17, 21],
  [22, 26],
  [27, 32],
  [33, 40],
  [41, 48],
];
export const isPort = (id: number) => id >= wings[6][0] && id <= wings[6][1];
export const isRail = (id: number) => id >= chapters[1].first && id <= chapters[1].last;
