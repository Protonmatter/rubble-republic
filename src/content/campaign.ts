/** The big thing to break in each mission, for the site plan. */
const SET_PIECES = [
  'A crate on a rope, loose pipes and a gas tank',
  'Three billboards that fall like dominoes',
  'TNT on a crane hook over the last house',
  'Four depots, a pipe rack and hanging crates',
  'Towers and scaffolding for the Paver to plough',
  'Two loads on hooks over the arena',
  'A chimney, and a crane full of TNT',
  'Gas tanks on the rooftops',
  'Crates hanging over both tunnels',
  'Two TNT cranes over the roads',
  'Two gas tanks on the arena floor',
  'Sandstone columns and a hanging block',
  'A chimney to drop across the road',
  'Stone blocks hanging in the galleries',
  'A chimney among the gas tanks',
  'Two stone blocks over the arena',
  'A crane on the way up',
  'A tower and a gas tank ahead of the avalanche',
  'Two lookout towers above the drop',
  'Meat racks above four rooms',
  'Two cranes over the arena',
  'Giant caps that topple like towers',
  'Three sacs hanging in the shaft',
  'Sacs and gas tanks over the nests',
  'Something soft over each heart',
  'Two cranes over the arena',
  'Loads and gas tanks between the floors',
  'Gas tanks in the side offices',
  'Three gravity anchors and a crane',
  'Two cranes over the arena',
  'Three cranes over the arena',
  'Two loads in the core',
  'Three moving freight lines','Reversing magnets and pipe racks','Release valves on a flooded quay',
  'Twin cranes carrying stone and TNT','Laser gates wired to the relays','A drill and three packed seams',
  'Conveyors on a sinking freighter','Two moving decks and a final flood',
  'Freight points and ticket booth','A suspended bus span','Two isolated power feeds','A brake drum and two trip levers',
  'Three moving carriages','Two linked routing switches','An advancing demolition rig','Armored couplers and the last train',
];
export const setPiece = (id: number): string => SET_PIECES[id - 1];
/** Column of the last ladder in mission 32. The level, the arrow and the marker all use it. */
export const FINAL_CLIMB = 32;
export {contractName} from './contracts.ts';
// Mission metadata: names, regions, novelties, rewards. Layouts live in missions.ts.
import { START_HEROES, PERKS, HATS } from './heroes.ts';
export type Biome = 'jungle' | 'city' | 'desert' | 'ice' | 'bio' | 'hq' | 'hub';
export interface MissionMeta { id: number; name: string; region: number; biome: Biome; brief: string; novelty: string; reward: string; music: string }
export const REGIONS = [
  { name: 'THE OVERBURDEN', biome: 'jungle' as Biome, sub: 'A jungle quarry with a parking problem' },
  { name: 'CEMENTVILLE', biome: 'city' as Biome, sub: 'Every home a loading bay' },
  { name: 'DRY SPELL', biome: 'desert' as Biome, sub: 'Sand is just unpaved potential' },
  { name: 'COLD STORAGE', biome: 'ice' as Biome, sub: 'Where assets are frozen' },
  { name: 'THE COMPOST', biome: 'bio' as Biome, sub: 'Research. Development. Mould.' },
  { name: 'MONOLITH TOWER', biome: 'hq' as Biome, sub: 'Visitor parking: 900 credits an hour' },
  {name:'THE DOCKLANDS',biome:'city' as Biome,sub:'All debts payable on delivery'},
  {name:'THE COMPANY LINE',biome:'city' as Biome,sub:'Last train for Home Turf'},
];
const M = (id: number, region: number, name: string, brief: string, novelty: string, reward: string, music = ''): MissionMeta =>
  ({ id, region, name, brief, novelty, reward, biome: REGIONS[region].biome, music: music || REGIONS[region].biome });
export const MISSIONS: MissionMeta[] = [
  M(1, 0, 'Break Room', 'Plant the charge on the survey spire.', 'Digging, captives and Car Park Guards', 'hat:1'),
  M(2, 0, 'Timber!', 'Cut one leg per billboard. The bonus booth needs both.', 'Collapsing towers, fire and Lobbers', 'weapon:flame'),
  M(3, 0, 'Swing Shift', 'Bring three riggers across the gorge.', 'Burnable rope bridges and Overachievers', 'hero:hook'),
  M(4, 0, 'Barrel Roll', 'Destroy four fuel depots.', 'Demolition goal, barrel chains and Riot Clerks', 'weapon:chain'),
  M(5, 0, 'Rush Hour', 'Outrun the paving machine.', 'A chasing Paver and Audit Hounds', 'perk:xlife'),
  M(6, 0, 'The Crusher', 'Scrap the excavator.', 'Boss: THE CRUSHER', 'hero:fuse', 'boss'),
  M(7, 1, 'Curb Appeal', 'Serve three landlords their notice.', 'Glass, multi-floor buildings and Window Snipers', 'power:jetpack'),
  M(8, 1, 'Rooftop Residuals', 'Reach the billboard, stay off the street.', 'Rooftop drops, jetpacks and Jetpack Reps', 'weapon:bazooka'),
  M(9, 1, 'Underground Economy', 'Cross the metro in the dark.', 'Darkness, live trains and Meter Turrets', 'hero:doc'),
  M(10, 1, 'Eviction Notice', 'Hold the community centre.', 'Wave defence and Wellness Officers', 'perk:xspec'),
  M(11, 1, 'Rainmaker', 'Ground the sales helicopter.', 'Boss: RAINMAKER', 'hero:vega', 'boss'),
  M(12, 2, 'Sandbagged', 'Dig to the buried spire.', 'Falling sand and Sand Middle-Managers', 'weapon:well'),
  M(13, 2, 'Payload', 'Escort the cart of severance pay.', 'Escort cart and Wreckers', 'power:mech'),
  M(14, 2, 'Pyramid Scheme', 'Loot the scheme from the inside.', 'Dart traps, boulders and Mandatory Retirees', 'hat:2'),
  M(15, 2, 'Oil Change', 'Light up three derricks.', 'Exploding oil and Hot Prospects', 'hero:jill'),
  M(16, 2, 'The Auditor', 'Survive the audit.', 'Boss: THE AUDITOR', 'perk:fastplant', 'boss'),
  M(17, 3, 'Slippery Slope', 'Climb the frozen works.', 'Ice physics and Yeti Temps', 'weapon:frost'),
  M(18, 3, 'Avalanche Policy', 'Go downhill. Quickly.', 'An avalanche race and Offsite Skiers', 'hat:3'),
  M(19, 3, 'Cable Guy', 'Ride the cable cars over nothing.', 'Moving platforms, wind and Hover Drones', 'hero:pigeon'),
  M(20, 3, 'Meat Locker', 'Free five frozen workers.', 'Rescue goal and Quiet Quitters', 'power:slowmo'),
  M(21, 3, 'Frostbite', 'Defrost the walker.', 'Boss: FROSTBITE', 'hero:unit', 'boss'),
  M(22, 4, 'Spore Subject', 'Burst three spore tanks.', 'Bounce caps and Mould Crawlers', 'weapon:acid'),
  M(23, 4, 'Acid Reflux', 'Climb. It is rising.', 'Rising acid and Reflux Spitters', 'perk:boots'),
  M(24, 4, 'Hive Mind', 'Burn four Synergy Nests.', 'Nests that spawn Synergy Mites', 'hat:4'),
  M(25, 4, 'Gut Feeling', 'Cut out both hearts.', 'Regrowing flesh and Pension Leeches', 'perk:padded'),
  M(26, 4, 'Mother Compost', 'Weed the garden.', 'Boss: MOTHER COMPOST', 'hero:whisper', 'boss'),
  M(27, 5, 'Lobbying', 'Find three keycards.', 'Keycard doors, laser gates and Consultants', 'weapon:laser'),
  M(28, 5, 'Elevator Pitch', 'Hold the lift for forty floors.', 'A rising lift and Payloaders', 'weapon:buzz'),
  M(29, 5, 'Low Gravity Situation', 'Break three gravity anchors.', 'Low gravity and Exo Troopers', 'perk:loot'),
  M(30, 5, 'The Merger', 'Dissolve both departments.', 'Twin bosses: HR-1 and HR-2', 'hat:5', 'boss'),
  M(31, 5, 'Hostile Takeover', 'Remove the CEO.', 'Boss: MAGNUS SLATE, and Golden Parachutes', 'hero:intern', 'boss'),
  M(32, 5, 'The Monolith', 'Bring it all down. Then run.', 'Final boss and a collapsing escape', 'hat:6', 'final'),
  M(33,6,'Port Authority','Ride the freight to the docks.','Moving steel containers','hero:pip','dock'),
  M(34,6,'Heavy Cargo','Destroy three scrap sorters.','Magnetic pipe racks','hero:bruno','dock'),
  M(35,6,'Under Pressure','Burst all three water mains.','A rising tide and relief valves','hero:redline','dock'),
  M(36,6,'The Harbormaster','Break the customs crane.','Boss · The Harbormaster','hero:connie','boss'),
  M(37,6,'Night Shift','Disable three power relays.','Linked security gates','hero:inspector','dock'),
  M(38,6,'Deep Trouble','Drill through to the spire.','A buried freight tunnel','hero:etta','dock'),
  M(39,6,'Abandon Ship','Outrun the sinking stern.','A disintegrating deck','hat:7','dock'),
  M(40,6,'Liquid Assets','Sink the floating fortress.','Boss · The Foreclosure','hat:8','final'),
  M(41,7,'Punch In','Shoot the switch to divert freight.','A split railway','print:Signal lamp'),
  M(42,7,'The Last Support','Cut the span or winch the weight.','A controlled collapse','print:Bridge plans'),
  M(43,7,'Live Wires','Isolate both feeds and cross the rails.','Electrified sleepers','print:Line tester'),
  M(44,7,'The Turnstile','Stop the inspection machine.','Boss · Sweep and brake','print:Brass token','boss'),
  M(45,7,'Quiet Car','Rescue all three night workers.','A moving rescue','print:Night pass'),
  M(46,7,'Change Here','Switch both lines to release freight.','A two-level interchange','print:Timetable'),
  M(47,7,'End of the Line','Restore three track links before the rig arrives.','A live demolition train','print:Rail spike'),
  M(48,7,'The Rail Baron','Break off the cars and wreck the engine.','Boss · The Rail Baron','print:Last ticket','final'),
];
export const META: Record<number, MissionMeta> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

const got = (cleared: number[], kind: string): string[] =>
  MISSIONS.filter((m) => cleared.includes(m.id) && m.reward.startsWith(kind + ':')).map((m) => m.reward.slice(kind.length + 1));
export const heroesFor = (c: number[]): string[] => [...START_HEROES, ...got(c, 'hero')];
export const cratesFor = (c: number[]): string[] => got(c, 'weapon');
export const powersFor = (c: number[]): string[] => ['shield', 'ammo', 'overtime', ...got(c, 'power')];
export const perksFor = (c: number[]): string[] => ['none', ...got(c, 'perk')];
export const hatsFor = (c: number[]): number[] => [0, ...got(c, 'hat').map(Number)];
export const unlockedTo = (c: number[]): number => { let n = 1; while (n < MISSIONS.length && c.includes(n)) n++; return n; };
export const REWARD_TEXT = (r: string, heroName: (id: string) => string, weapon: (id: string) => string, power: (id: string) => string): string => {
  const [k, v] = r.split(':');
  return k==='print'?'SOUVENIR / '+v:k === 'hero' ? `NEW HERO: ${heroName(v)}` : k === 'weapon' ? `CRATE WEAPON: ${weapon(v)}` : k === 'power' ? `POWER-UP: ${power(v)}`
    : k === 'perk' ? `PERK: ${PERKS[v].name}` : `HAT: ${HATS[Number(v)]}`;
};
