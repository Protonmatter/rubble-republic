export interface HeroDef {
  id: string; name: string; title: string; quote: string; weapon: string;
  spec: string; specName: string; ammo: number; specDesc: string;
  pas: string; pasName: string; pasDesc: string; speed: number; jump: number; color: string;
}
const h = (id: string, name: string, title: string, quote: string, weapon: string, spec: string, specName: string, ammo: number, specDesc: string,
  pas: string, pasName: string, pasDesc: string, speed: number, jump: number, color: string): HeroDef =>
  ({ id, name, title, quote, weapon, spec, specName, ammo, specDesc, pas, pasName, pasDesc, speed, jump, color });

export const HEROES: HeroDef[] = [
  h('mags', 'Mags Calloway', 'Quarry forewoman', 'Safety third.', 'rivet', 'dynamite', 'Dynamite Bundle', 4, 'Bouncing explosive with a short fuse',
    'steward', 'Shop Steward', 'Freeing a captive refills your special', 2.15, 5.2, '#ff9d2e'),
  h('ton', 'Big Tonnage', 'Heavy freight', 'I am the wide load.', 'nail', 'rockets', 'Rush Delivery', 3, 'Six seeking rockets',
    'stomp', 'Wide Load', 'Landing on enemies flattens them', 1.85, 4.9, '#4fb0ff'),
  h('sparks', 'Sparks Okonkwo', 'Rogue electrician', 'Did you ground that? No.', 'arc', 'emp', 'Blackout Pulse', 3, 'Shocks all, stuns machines for 4 seconds',
    'insulated', 'Insulated', 'Immune to shock and laser gates', 2.2, 5.2, '#ffe14a'),
  h('fuse', 'Fuse', 'Certified arsonist', 'It was cold in here.', 'pellet', 'molotov', 'Hot Desk', 5, 'Bottle that spreads fire',
    'fireproof', 'Fireproof', 'Fire and lava splash cannot kill you', 2.15, 5.2, '#ff5a3c'),
  h('vega', 'Dolores Vega', 'Demolitions poet', 'Roses are red. Duck.', 'lob', 'sticky', 'Sticky Notes', 6, 'Charges that cling, then burst',
    'blastproof', 'Blast Jockey', 'Your own blasts launch you upward', 2.1, 5.2, '#ff6fb0'),
  h('hook', 'Hook Halloran', 'Crane operator', 'Going up.', 'harpoon', 'grapple', 'Tow Cable', 9, 'Zips you to what it hits',
    'doublejump', 'Second Wind', 'A third jump in mid-air', 2.2, 5.1, '#3fd6c0'),
  h('whisper', 'Whisper', 'Night-shift roofer', '...', 'saw', 'cloak', 'Off The Clock', 3, 'Invisible for 4 seconds',
    'airdash', 'Shingle Slide', 'Jump a third time to dash', 2.45, 5.3, '#b48cff'),
  h('doc', 'Doc Ricochet', 'Site medic', 'This may bounce a bit.', 'rico', 'bubble', 'Quarantine Dome', 3, 'Dome that stops shots and revives a teammate',
    'triage', 'Triage', 'Every 8 kills returns one special', 2.15, 5.2, '#7dff8a'),
  h('jill', 'Jackhammer Jill', 'Road crew legend', 'Knock knock.', 'shock', 'quake', 'Pothole Maker', 4, 'Slam that digs and flattens',
    'digger', 'Deep Digger', 'Melee cuts a taller, deeper hole', 2.05, 5.2, '#ffd08a'),
  h('pigeon', 'Colonel Pigeon', 'Retired surveyor', 'Coo.', 'rail', 'airstrike', 'Bird Drop', 3, 'Calls a bombing run ahead of you',
    'glide', 'Coat Tails', 'Hold jump to glide', 2.1, 5.2, '#c9d3e6'),
  h('unit', 'Unit B-0B', 'Unpaid janitor robot', 'SPILL DETECTED: YOU.', 'beam', 'timewarp', 'Low Power Mode', 3, 'Slows all enemies for 4 seconds',
    'armor', 'Chassis', 'Survives the first hit of each life', 2.0, 5.2, '#9aa7b8'),
  h('intern', 'The Intern', 'Day one', 'Is this paid?', 'bean', 'espresso', 'Quad Espresso', 3, 'Untouchable speed for 4 seconds',
    'fast', 'Eager', 'Runs 25 percent faster and jumps higher', 2.7, 5.6, '#e8b06a'),
  h('bruno','Bruno Ballast','Scrapyard captain','Loose change?','coil','polarity','Reverse Polarity',6,'Fling scrap and enemies away',
    'salvage','Scrap Armor','Magnetizing a target repairs one plate',1.95,5,'#e06656'),
  h('connie','Connie Cast','Concrete finisher','Leave your initials.','grout','pour','Quick Set',6,'Cast cover and reinforce nearby walls',
    'mason','Fresh Mix','Reinforces new cover',2.1,5.2,'#efc171'),
  h('redline','Redline','Fireboat pilot','Make a splash.','spray','hose','Full Ahead',6,'Launch on a water jet and douse flames',
    'bilge','Bilge Pump','Water pressure keeps you above the tide',2.35,5.25,'#40ccff'),
  h('inspector','The Inspector','Wharf detective','I have a permit.','bow','audit','Field Audit',5,'Stun enemies and expose infiltrators',
    'scope','Night Scope','See deeper into blackouts',2.12,5.4,'#91f0a8'),
];
export const HERO: Record<string, HeroDef> = Object.fromEntries(HEROES.map((x) => [x.id, x]));
// Dockworker contracts also loan their specialists to new players.
HERO.pip=h('pip','Pip Rafter','Crane operator','Mind the load.','buzz','brace','Safety Deck',5,'Lay a six-plank walkway ahead',
  'hardhat','Load Rated','Falling rubble cannot crush you',2.1,5.2,'#60ebd1');
HERO.etta=h('etta','Etta Core','Boring engineer','Going down.','flame','bore','Core Sample',6,'Bore a deep shaft beneath your boots',
  'rigging','Reinforced Cab','Your drill rig has 50 percent more armor',2.15,5.3,'#ff9966');
HEROES.push(HERO.pip,HERO.etta);
/** One melee per hero. rx and ry are the reach in pixels, tile is damage to terrain, toss sends light enemies flying at that speed. */
export interface Melee { name: string; desc: string; dmg: number; tile: number; rx: number; ry: number; toss?: number; lift?: number; act?: string }
export const MELEE: Record<string, Melee> = {
  mags: { name: 'Pry Bar', desc: 'Bats people across the yard', dmg: 5, tile: 3, rx: 26, ry: 18, toss: 6, lift: 2.6 },
  ton: { name: 'Shoulder Charge', desc: 'Runs through walls and people', dmg: 6, tile: 5, rx: 22, ry: 22, toss: 5.5, lift: 3, act: 'ram' },
  sparks: { name: 'Jumper Cables', desc: 'Shock jumps to two more', dmg: 4, tile: 3, rx: 28, ry: 18, act: 'chain' },
  fuse: { name: 'Road Flare', desc: 'Sets them alight and running', dmg: 1, tile: 3, rx: 30, ry: 18, act: 'torch' },
  vega: { name: 'Steel-Toe Kick', desc: 'Kicks them sky high', dmg: 2, tile: 3, rx: 24, ry: 18, toss: 2.4, lift: 7 },
  hook: { name: 'Gaff Hook', desc: 'Yanks a distant enemy to you', dmg: 3, tile: 3, rx: 84, ry: 16, act: 'yank' },
  whisper: { name: 'Shingle Cut', desc: 'Dashes clean through', dmg: 9, tile: 3, rx: 44, ry: 18, act: 'dash' },
  doc: { name: 'Sedative', desc: 'Puts a crowd to sleep', dmg: 2, tile: 3, rx: 34, ry: 26, act: 'sleep' },
  jill: { name: 'Jackhammer', desc: 'Digs a tall, deep hole', dmg: 7, tile: 6, rx: 24, ry: 26 },
  pigeon: { name: 'Coat Flap', desc: 'A gust that clears the room', dmg: 1, tile: 3, rx: 66, ry: 34, toss: 4.6, lift: 3.2, act: 'gust' },
  unit: { name: 'Piston Fist', desc: 'Punches three tiles deep', dmg: 6, tile: 5, rx: 26, ry: 18, toss: 8, lift: 1.4, act: 'piston' },
  intern: { name: 'Stapler', desc: 'Very fast, very many', dmg: 3, tile: 3, rx: 24, ry: 18, act: 'quick' },
  bruno:{name:'Anchor',desc:'Drag and throw',dmg:8,tile:4,rx:28,ry:26,toss:7,lift:3},
  connie:{name:'Trowel',desc:'Cut through rebar',dmg:5,tile:7,rx:28,ry:22},
  redline:{name:'Water Hammer',desc:'Send the crew surfing',dmg:4,tile:3,rx:42,ry:24,toss:6,lift:4},
  inspector:{name:'Citation',desc:'A long reaching stamp',dmg:6,tile:4,rx:38,ry:18},
  pip: { name: 'Load Swing', desc: 'Swings a pallet overhead', dmg: 6, tile: 4, rx: 34, ry: 34, toss: 5, lift: 4 },
  etta: { name: 'Core Auger', desc: 'Drills forward and down', dmg: 7, tile: 6, rx: 24, ry: 24, act: 'auger' },
};
export const START_HEROES = ['mags', 'ton', 'sparks'];

export const PERKS: Record<string, { name: string; desc: string }> = {
  none: { name: 'No perk', desc: 'Pure and simple' },
  xlife: { name: 'Union Contract', desc: 'Start missions with +2 lives' },
  xspec: { name: 'Tool Belt', desc: '+2 special charges' },
  fastplant: { name: 'Quick Hands', desc: 'Plant and rescue twice as fast' },
  padded: { name: 'Padded Vest', desc: 'Start each life with a shield for 8 seconds' },
  loot: { name: 'Forklift Licence', desc: 'Crate weapons carry double ammo' },
  boots: { name: 'Steel Toecaps', desc: 'Spikes cannot kill you' },
};
export const HATS = ['none', 'cone', 'crown', 'pan', 'propeller', 'plant', 'halo','buoy','captain'];
