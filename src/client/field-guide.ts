// Fixed press order, independent of unlock order and hero selection.
export const plates = [
  ['mags', 'ton', 'sparks', 'fuse', 'vega', 'hook'],
  ['whisper', 'doc', 'jill', 'pigeon', 'unit', 'intern'],
  ['bruno', 'connie', 'redline', 'inspector', 'pip', 'etta'],
  ['crusher', 'rainmaker', 'auditor', 'frostbite', 'mother', 'monolith'],
  ['hrone', 'hrtwo', 'slate', 'harbor', 'dread', 'radio'],
  ['turnstile','baron'],
];
export const portraits = new Map(plates.flat().map((id, i) => [id, i]));
export const encounters: Record<number, string[]> = {
  6: ['crusher'],
  11: ['rainmaker'],
  16: ['auditor'],
  21: ['frostbite'],
  26: ['mother'],
  30: ['hrone', 'hrtwo'],
  31: ['slate'],
  32: ['monolith'],
  36: ['harbor'],
  40: ['dread'],44:['turnstile'],48:['baron'],
};
export const bosses = Object.entries(encounters).flatMap(([mission, ids]) =>
  ids.map((id) => ({ id, mission: Number(mission) })),
);

export const biographies: Record<string, string> = {
  mags: 'When the quarry closed, Mags clocked in anyway. By lunch she had a crew and a very short list of walls.',
  ton: 'The freight lift broke on his first shift. He carried it upstairs to maintenance.',
  sparks: 'She wired the first free streetlight in Cementville. The power bill went to Slate.',
  fuse: 'The fire marshal collects his autograph. Usually at the bottom of an incident report.',
  vega: 'She times every blast to the last line of a poem. The audience knows when to duck.',
  hook: 'Forty years on the gantry. He can land a hook in a coffee mug without spilling a drop.',
  whisper: 'By dawn the roof is patched, the rent notices are gone and nobody remembers seeing a ladder.',
  doc: 'He ran the night clinic from a moving ambulance. His trick shots started with a roll of gauze.',
  jill: 'She knows which streets are hollow by the sound of her boots. She laid half of them herself.',
  pigeon: 'The survey office took his pension. He kept the aerial maps and a rooftop full of informants.',
  unit: 'Its final work order said to remove all industrial waste. Management made the list.',
  intern: 'Sent to make copies. Came back with the deeds to the docks and a fresh pot of coffee.',
  bruno: 'Every bolt in the scrapyard has a price. Bruno remembers who paid it the first time.',
  connie: 'Her initials are in every sidewalk on the wharf. Look for the arrows she left beside them.',
  redline: 'She piloted the fireboat through a flooded warehouse to put out a fire on the third floor.',
  inspector: 'He knows the harbor code by heart. He wrote the clause that lets a crew seize its own pier.',
  pip: 'He learned to walk on a crane rail. Now he builds a way across for the rest of us.',
  etta: 'Etta dug the service tunnel under the bay. Somewhere down there her lunch is still on break.',
};

export const intel: Record<string, string> = {
 turnstile:'Three beams sweep from low to high. Press Up at a lever during the sweep to jam the drum.',
 baron:'Each gold coupler absorbs a quarter of incoming damage. Break both before the final steam charge.',
  crusher: 'Jump the charge. Keep moving when the bucket rises and leave room for the landing.',
  rainmaker: 'Move out from under the bomb run. Watch the three dotted lanes before a volley.',
  auditor: 'Step away from the drill line. Take the gap between spirals as it surfaces.',
  frostbite: 'Bring fire to the ice walker. Move clear of the laser column before it lights.',
  mother: 'Burn the nest from the side. Slip between acid drops and clear the reinforcements.',
  hrone: 'The green unit charges on the ground. Jump it and watch the red drone overhead.',
  hrtwo: 'The red drone drops bombs while its partner charges. Leave the marked laser column.',
  slate: 'Leave a landing lane for the suit. Change direction once the rockets commit.',
  monolith: 'Move through the gaps in the spiral. Save a clear path to the ladder for the escape.',
  harbor: 'Watch the winch. Move away from the landing, then jump the charge and clear the laser marks.',
  dread: 'Stay off the bomb line. Use the moving decks to change height between volleys.',
};

export const UNIFORM_CLEARS = 3;
export function wearingNightShift(
  book: { mastery: Record<string, number>; uniforms?: string[] },
  id: string,
) {
  return book.mastery[id] >= UNIFORM_CLEARS && !!book.uniforms?.includes(id);
}
