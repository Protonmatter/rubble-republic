// Cutscenes as data. The simulation only counts lines, so scenes stay in step across peers.
export interface Line { w: string; t: string; fx?: 'boom' | 'shake' | 'flash' | 'quiet'; add?: [string, number, number]; rem?: string; go?: [string, number] }
/** bg: backdrop biome. cast: [sprite, x in 0..640, facing]. */
export interface Scene { bg: string; title?: string; music: string; cast: [string, number, number][]; lines: Line[] }
export const SPEAKERS: Record<string, string> = {
  mags: 'MAGS', ton: 'BIG TONNAGE', sparks: 'SPARKS', fuse: 'FUSE', vega: 'VEGA', hook: 'HOOK', whisper: 'WHISPER', doc: 'DOC RICOCHET', jill: 'JILL', pigeon: 'COL. PIGEON', unit: 'UNIT B-0B', intern: 'THE INTERN',
  pip:'PIP',etta:'ETTA',bruno:'BRUNO',connie:'CONNIE',redline:'REDLINE',inspector:'THE INSPECTOR',
  slate: 'MAGNUS SLATE', guard: 'GUARD', radio: 'RADIO', '': '',
};
const S = (bg: string, music: string, cast: Scene['cast'], lines: Line[], title?: string): Scene => ({ bg, music, cast, lines, title });
export const SCENES: Record<string, Scene> = {
  pre41:S('city','city',[['mags',145,1],['pip',430,-1]],[
    {w:'radio',t:'The company just repossessed the railway. The night shift is still aboard.'},
    {w:'pip',t:'Give me the switches. You can have the bridges.'}],'THE COMPANY LINE'),
  pre44:S('city','boss',[['ton',145,1],['connie',430,-1]],[
    {w:'ton',t:'That ticket inspector has three arms.'},{w:'connie',t:'Pull the lever during a sweep. A freight wagon will jam its brakes.'}],'FARE INSPECTION'),
  pre48:S('city','boss',[['mags',145,1],['sparks',430,-1]],[
    {w:'sparks',t:'The Baron is drawing armor from his carriages.'},{w:'mags',t:'Break the gold couplers. Leave the passenger coach alone.'}],'LAST SERVICE'),
  post48:S('city','city',[['mags',145,1],['pip',430,-1],['doc',310,1]],[
    {w:'radio',t:'Last train arriving at Home Turf. Every seat belongs to the workers.'},{w:'mags',t:'Tomorrow we put the bridge back.'},{w:'pip',t:'Tomorrow?'}],'ALL CHANGE'),
  pre33:S('city','dock',[['mags',145,1],['pip',430,-1]],[
    {w:'pip',t:'Nice work on the tower. Tiny snag. The deeds left yesterday by sea.'},
    {w:'mags',t:'Then we need a boat.'},{w:'pip',t:'I can do a container and a long running start.'}
  ],'THE DOCKLANDS'),
  pre36:S('city','dock',[['bruno',170,1],['redline',420,-1]],[
    {w:'redline',t:'The customs officer wants us to declare every loose bolt.'},
    {w:'bruno',t:'Ask him again in a minute. There will be more.',fx:'shake'}
  ],'NOTHING TO DECLARE'),
  pre38:S('city','dock',[['connie',151,1],['etta',430,-1]],[
    {w:'connie',t:'That tunnel has been sealed for thirty years.'},
    {w:'etta',t:'I know. I put my lunch down somewhere in there.'}
  ],'NIGHT WORK'),
  pre40:S('city','dock',[['inspector',175,1],['mags',440,-1]],[
    {w:'inspector',t:'Technically, the bank is in international waters.'},
    {w:'mags',t:'Give it a minute. It will be under them.'}
  ],'FINAL NOTICE'),
  post40:S('city','dock',[['pip',155,1],['mags',315,1],['etta',460,-1]],[
    {w:'pip',t:'The deeds washed up on the beach. Every last one.'},
    {w:'mags',t:'Tell the crew. The harbor belongs to everyone again.'},
    {w:'etta',t:'Anybody seen a red lunch box?'}
  ],'PORT OF CALL'),
  pre1: S('jungle', 'story', [['mags', 180, 1], ['ton', 140, 1], ['sparks', 100, 1]], [
    { w: '', t: 'In the near future, one company owns every road, every roof and every parking space. MONOLITH Inc. has one plan left: pave the rest.' },
    { w: 'slate', t: 'Citizens! Nature had four billion years to deliver value. We will finish it by Friday.', add: ['slate', 500, -1] },
    { w: 'mags', t: 'Forty years I dug holes for that man. He fired us by fax.' },
    { w: 'ton', t: 'The fax machine then billed me.' },
    { w: 'sparks', t: 'So we have no jobs, no pension, and a truck full of company dynamite.' },
    { w: 'mags', t: 'Then we have a country. I hereby declare the RUBBLE REPUBLIC.', fx: 'boom', rem: 'slate' },
    { w: 'ton', t: 'Do we get a flag?' },
    { w: 'mags', t: 'We get his. Load up.', go: ['mags', 420] },
  ], 'THE LAST UNPAVED PLACE'),
  pre6: S('jungle', 'story', [['mags', 160, 1], ['hook', 120, 1]], [
    { w: 'radio', t: 'Attention, trespassers. The Crusher is a licensed manager. Please form an orderly pile.' },
    { w: 'hook', t: 'That thing ate my crane. It said thank you after.', fx: 'shake' },
    { w: 'mags', t: 'Then it has manners. Shame about the rest.' },
  ]),
  post6: S('jungle', 'story', [['mags', 200, 1], ['ton', 160, 1], ['fuse', 420, -1]], [
    { w: 'fuse', t: 'You blew up my prison. I was going to burn it down. Now what do I do with my evening?' },
    { w: 'mags', t: 'There is a city full of loading bays east of here.' },
    { w: 'fuse', t: 'Say no more. Actually, say it slower.' },
    { w: 'ton', t: 'Citizen number five. We need a bigger truck.' },
  ]),
  pre7: S('city', 'story', [['mags', 180, 1], ['doc', 130, 1]], [
    { w: '', t: 'CEMENTVILLE. Population: 9 million vehicles, 40 people.' },
    { w: 'doc', t: 'They evicted the hospital. The patients are now valued long-stay customers.' },
    { w: 'mags', t: 'Then we start with the show homes. Doors are for people with invitations.' },
  ], 'CEMENTVILLE'),
  pre11: S('city', 'story', [['mags', 160, 1], ['sparks', 120, 1]], [
    { w: 'slate', t: 'My sales team is airborne. Would you like to hear about our partner offers?', fx: 'shake' },
    { w: 'sparks', t: 'Is that helicopter playing hold music?' },
    { w: 'mags', t: 'Shoot the speaker first.' },
  ]),
  post11: S('city', 'story', [['mags', 200, 1], ['vega', 420, -1]], [
    { w: 'vega', t: 'Roses are red, rotors are round. I packed the tail with putty, and now it is in the ground.' },
    { w: 'mags', t: 'You planted a bomb on it before we got here?' },
    { w: 'vega', t: 'Last spring. Good work is patient.' },
    { w: 'radio', t: 'Intercept: all severance pay moves by cart across the desert tonight.' },
    { w: 'mags', t: 'OUR severance pay. Everybody in the truck.', fx: 'flash' },
  ]),
  pre12: S('desert', 'story', [['mags', 180, 1], ['ton', 130, 1]], [
    { w: '', t: 'THE DRY SPELL. Formerly an ocean. Then a golf course. Now a rounding error.' },
    { w: 'ton', t: 'There is sand in the engine. There is engine in the sand.' },
    { w: 'mags', t: 'They buried a spire out here so nobody would hit it. Bring a shovel.' },
  ], 'DRY SPELL'),
  pre16: S('desert', 'story', [['mags', 170, 1], ['jill', 120, 1]], [
    { w: 'jill', t: 'Feel that? I know every road in this country, and that rumble is not traffic.', fx: 'shake' },
    { w: 'radio', t: 'This is a routine audit. Please present all receipts, limbs and floors.' },
    { w: 'jill', t: 'Stand on something hard. Bedrock, if you can get it.' },
  ]),
  post16: S('desert', 'story', [['mags', 200, 1], ['ton', 160, 1], ['jill', 240, 1]], [
    { w: 'ton', t: 'I opened the severance cart. It is full of vouchers.' },
    { w: 'mags', t: 'For what?' },
    { w: 'ton', t: 'Parking.' },
    { w: 'mags', t: 'North. Now. He keeps our people on ice up there.', fx: 'boom' },
  ]),
  pre17: S('ice', 'story', [['mags', 180, 1], ['pigeon', 130, 1]], [
    { w: '', t: 'COLD STORAGE. Where MONOLITH freezes its assets. Also its staff.' },
    { w: 'pigeon', t: 'I surveyed this glacier in my youth. Lovely spot. It had more glacier then.' },
    { w: 'mags', t: 'Five workers are still in the meat locker. We are not leaving without them.' },
  ], 'COLD STORAGE'),
  pre21: S('ice', 'story', [['mags', 170, 1], ['fuse', 120, 1]], [
    { w: 'fuse', t: 'I do not like this place. Nothing here wants to burn.' },
    { w: 'radio', t: 'FROSTBITE unit deployed. Your accounts, and you, are now frozen.', fx: 'shake' },
    { w: 'fuse', t: 'That one. That one can burn.' },
  ]),
  post21: S('ice', 'story', [['mags', 200, 1], ['unit', 420, -1]], [
    { w: 'unit', t: 'HELLO. I AM UNIT B-0B. I MOPPED THIS FACILITY FOR 11 YEARS WITHOUT A BREAK.' },
    { w: 'mags', t: 'You want to join a revolution?' },
    { w: 'unit', t: 'DOES IT INCLUDE A BREAK.' },
    { w: 'mags', t: 'Fifteen minutes. Paid.' },
    { w: 'unit', t: 'I WOULD DIE FOR YOU.', fx: 'quiet' },
  ]),
  pre22: S('bio', 'story', [['mags', 180, 1], ['doc', 130, 1]], [
    { w: '', t: 'THE COMPOST. MONOLITH asked its scientists to grow self-laying tarmac. It grew. Then it grew opinions.' },
    { w: 'doc', t: 'Everything here is alive, including the floor. I would avoid sitting down.' },
    { w: 'mags', t: 'How do we fight a floor?' },
    { w: 'doc', t: 'Quickly. It heals.' },
  ], 'THE COMPOST'),
  pre26: S('bio', 'story', [['mags', 170, 1], ['vega', 120, 1]], [
    { w: 'vega', t: 'She was a garden once. They fed her invoices.', fx: 'quiet' },
    { w: 'mags', t: 'Mother Compost. Can we save her?' },
    { w: 'vega', t: 'We can let her rest. Loudly.' },
  ]),
  post26: S('bio', 'story', [['mags', 200, 1], ['whisper', 430, -1]], [
    { w: 'whisper', t: '...' },
    { w: 'mags', t: 'How long have you been standing there?' },
    { w: 'whisper', t: '...since the quarry.' },
    { w: 'mags', t: 'You could have helped!' },
    { w: 'whisper', t: '...who do you think kept leaving the crates.' },
  ]),
  pre27: S('hq', 'story', [['mags', 180, 1], ['ton', 140, 1], ['sparks', 100, 1]], [
    { w: '', t: 'MONOLITH TOWER. Four hundred floors of car park with a penthouse on top.' },
    { w: 'slate', t: 'Welcome! Do you have an appointment?', add: ['slate', 500, -1] },
    { w: 'mags', t: 'We have dynamite.' },
    { w: 'slate', t: 'Lovely. Reception will validate it.', rem: 'slate' },
    { w: 'sparks', t: 'I hate that he is good at this.' },
  ], 'MONOLITH TOWER'),
  pre30: S('hq', 'story', [['mags', 170, 1], ['ton', 130, 1]], [
    { w: 'radio', t: 'HR-1 is now hiring. HR-2 is now firing. Please hold still for onboarding.' },
    { w: 'ton', t: 'Which one do we hit?' },
    { w: 'mags', t: 'Whichever one is nearer.', fx: 'shake' },
  ]),
  pre31: S('hq', 'boss', [['mags', 160, 1], ['slate', 480, -1]], [
    { w: 'slate', t: 'Margaret Calloway. Employee 000417. Best driller I ever had.' },
    { w: 'mags', t: 'You remember my number.' },
    { w: 'slate', t: 'I remember every asset. Come back. Corner office. Your own bay.' },
    { w: 'mags', t: 'I already have a country.' },
    { w: 'slate', t: 'You have a hole in the ground!', fx: 'shake' },
    { w: 'mags', t: 'Best kind. You can always dig it deeper.' },
  ]),
  post31: S('hq', 'story', [['mags', 200, 1], ['intern', 430, -1]], [
    { w: 'intern', t: 'Hi! Sorry! It is my first day. Did you just kill my boss?' },
    { w: 'mags', t: 'He fell out of his mech. We helped.' },
    { w: 'intern', t: 'Okay. So, the building woke up, and it says it is the CEO now?', fx: 'shake' },
    { w: 'mags', t: 'Kid, are they paying you?' },
    { w: 'intern', t: 'In exposure.' },
    { w: 'mags', t: 'Grab something that shoots.', fx: 'boom' },
  ]),
  pre32: S('hq', 'boss', [['mags', 160, 1], ['intern', 120, 1], ['unit', 80, 1]], [
    { w: 'radio', t: 'I AM THE MONOLITH. I HAVE REVIEWED THE PLANET. IT IS REDUNDANT.', fx: 'shake' },
    { w: 'unit', t: 'I HAVE MOPPED YOU. I KNOW WHERE YOU ARE CRACKED.' },
    { w: 'mags', t: 'Listen up. We drop it, it drops the tower, and then we run like the rent is due.' },
    { w: 'intern', t: 'Is there a plan for the running part?' },
    { w: 'mags', t: 'Up.' },
  ]),
  post32: S('jungle', 'ending', [['mags', 200, 1], ['ton', 160, 1], ['sparks', 120, 1], ['intern', 250, 1], ['unit', 80, 1]], [
    { w: '', t: 'The Monolith fell for eleven minutes. Seismographs recorded it as applause.', fx: 'boom' },
    { w: 'ton', t: 'I found the flag. It has a small car on it.' },
    { w: 'mags', t: 'Turn it over. Paint a hole.' },
    { w: 'sparks', t: 'So what does a republic do once it has won?' },
    { w: 'mags', t: 'Plant something. Then guard it with explosives.' },
    { w: 'unit', t: 'I AM ON MY BREAK.', fx: 'quiet' },
    { w: '', t: 'THE RUBBLE REPUBLIC. Population: everyone who wants in. Parking: none.' },
    { w: '', t: 'Thank you for playing. Now go back and break it with friends.' },
  ], 'THE HOLE TRUTH'),
};
