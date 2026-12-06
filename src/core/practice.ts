import type { Brain } from './brain.js';
import type { Manuscript } from './manuscript.js';
import type { Structure } from './structure.js';

// The Practice Book: The Keeper of Gull Point, the guide's own example novel, made into a real book the writer
// can open and try anything in (move scenes, ink and pencil, the Braid, Book Design) without touching her own
// books. Everything in it follows the guide's canon. Start It Over throws it away and makes a fresh one.

export const PRACTICE_TITLE = 'The Keeper of Gull Point (Practice Book)';

const P = (...lines: string[]) => lines.join('\n\n');

const CH1_S1 = P(
  'The lamp came on at 4:52, the way it had every October evening since the light was automated, and Marisol Vega ate her supper on the gallery beneath it anyway, as if it still needed her.',
  'Cod, potatoes, the last of the kale. The radio sat inside on the logbook desk, switched off. It had been switched off for twelve years, except for weather.',
  'Below her the water went from pewter to ink. The ferry was already done for the week. After the fifteenth it ran twice, and not at all in fog, and the island settled into its long quiet like a dog turning three times before it lies down.',
  'She liked it. She told herself she liked it. A keeper keeps watch, her father used to say, and she had kept it longer than he had.',
  'The beam swung out over the water and came back, out and back, and she counted it without meaning to. Seven seconds. She had counted it the night Eli went out, too.',
);
const CH1_S2 = P(
  'The boat was in the cove at first light, nosed into the rocks below the fog bell, rocking as if someone had only just stepped out of it.',
  'Marisol knew it before she was halfway down the path. The blue hull. The patched gunwale. The name, Birdie, that Eli had painted on the stern because it was the name Cyrus called her and it made her furious.',
  'It had been gone twelve years. It had gone down with him.',
  'She climbed in. Rainwater in the bilge, a coil of line, and on the thwart, laid out neat as a place setting, a knife with a cork handle. His knife. He had carved the E into the handle the summer he turned fifteen.',
  'Someone had sent the boat back. Someone wanted her to see it.',
  'She looked up at the harbor, at the light in the harbor office window, and for the first time in twelve years she did not trust what she saw.',
);
const CH2_S1 = P(
  'Cyrus Hale had the kettle on before she reached the top of the stairs. He always did. He poured her tea into the chipped mug, the one with the gull on it, the one he had given her when she was nine.',
  '"Birdie," he said. "You\'re up early."',
  '"Eli\'s boat is in the cove."',
  'He turned his good ear toward her, the right one, and she watched him decide whether he had heard her.',
  '"That boat went down," he said.',
  '"Then who tied it up?"',
  'He did not answer. He set the mug in front of her and kept his hand on it a moment too long, and she noticed, and he saw her notice.',
);

export function makePractice(brain: Brain, ms: Manuscript, st: Structure) {
  const project = brain.createProject(PRACTICE_TITLE, { practice: true });
  const pid = project.id as string;
  const say = (id: string, field: string, value: unknown, inPencil = false) =>
    brain.addStatement({ elementId: id, field, value, status: inPencil ? 'developing' : 'established', speaker: { kind: 'author' } });
  const el = (kind: string, title: string, fields: Record<string, string> = {}, pencil: string[] = []) => {
    const e = brain.createElement(pid, { kind, title });
    for (const [k, v] of Object.entries(fields)) say(e.id as string, k, v, pencil.includes(k));
    return e.id as string;
  };

  // The Story World
  const world = brain.elements(pid, { kind: 'storyworld' })[0]?.id as string | undefined;
  const sw = world ?? el('storyworld', 'The Story World');
  say(sw, 'logline', 'When her drowned brother\'s boat drifts home twelve years later, a lighthouse keeper who trusts no one must find out who sent it, even if the answer is the man who raised her.');
  say(sw, 'era', 'October 2024, on Gull Point, an island in the Sound, with Port Ellery across the water.');
  say(sw, 'atmosphere_now', 'Fog season. The ferry runs twice a week after October 15, and not at all in fog.');

  // The cast
  const marisol = el('character', 'Marisol Vega', {
    role: 'The hero. The keeper of Gull Point Light.',
    age: '41 (born 1983).',
    occupation: 'Keeper of Gull Point Light. Worked under her father until he died.',
    heritage: 'Her grandparents came from the Azores. She knows the Portuguese swear words and the prayers.',
    orientation: 'Lesbian.',
    core_value: 'Trust.',
    force_inner: 'Doubt: she checks everything twice and calls it keeping watch.',
    negation_of_negation: 'Trusting no one, and calling it keeping watch.',
    wound_event: 'On October 19, 2012, she told her brother Eli to take the boat out. He drowned.',
  });
  const eli = el('character', 'Eli Vega', {
    role: 'Marisol\'s younger brother. Drowned at 17.',
    born: '1995.',
    history: 'Took the boat out on October 19, 2012, because Marisol told him to go. His mayday came in at 11:40 p.m.',
  });
  const ana = el('character', 'Ana Ruiz', {
    role: 'The new doctor in Port Ellery. The B story.',
    heritage: 'Black and Puerto Rican, raised in the Bronx.',
    enneagram: 'Type 7.',
    beliefs: 'Her Lie: if I stay too long, I\'ll be trapped.',
  });
  const cyrus = el('character', 'Cyrus Hale', {
    role: 'The harbor master. Raised Marisol as much as her father did.',
    heritage: 'Irish American, fourth generation on the island.',
    physical: 'Hard of hearing in his left ear.',
    occupation: 'Harbor master; chairs the harbor commission.',
    habits: 'Calls Marisol Birdie. Has given her tea in the same chipped mug since she was a girl.',
    motivation_unconscious: 'Protects his son, whatever it costs.',
    history: 'Heard Eli\'s mayday and did not launch the boat.',
  }, ['motivation_unconscious']);
  say(cyrus, 'facts', 'Cut the empty boat\'s mooring line.', true);
  brain.setAlsoCalled(marisol, [{ name: 'Birdie', whoId: cyrus, who: 'Cyrus Hale', how: 'Since she was a girl. Eli painted it on the boat\'s stern to tease her.' }]);

  // Places and things
  const light = el('location', 'Gull Point Light', { description: 'The lighthouse at the end of the island. Automated, but Marisol still keeps it. The beam turns every seven seconds.' });
  const office = el('location', 'The Harbor Office', { description: 'Above the fish house in Port Ellery. A kettle, a radio that is never off, and the harbor ledger.' });
  const boat = el('object', 'The Empty Boat', { description: 'Eli\'s boat, with Birdie painted on the stern. Lost with him in 2012; back in the cove twelve years later.' });
  el('object', 'Eli\'s Knife', { description: 'Cork handle, an E carved in it. Found on the thwart of the empty boat. It proves Eli was on the boat.' });
  el('object', 'The Harbor Ledger', { description: 'The harbor office\'s record of every launch. A page is missing from October 2012.' }, ['description']);

  // The storylines, and the value they fight over
  const a = el('storyline', 'Who sent the boat', { letter: 'A', values: 'Trust', value_positive: 'Trust', value_contrary: 'Doubt', value_contradictory: 'Betrayal', value_negation: 'Trusting no one and calling it keeping watch' });
  const b = el('storyline', 'Marisol and Ana', { letter: 'B', values: 'Love' });
  const c = el('storyline', 'Cyrus\'s debt', { letter: 'C', values: 'Loyalty' });

  // The plan: Save the Cat, with a few cards on the board
  st.applySaveTheCat(pid);
  const beat = (k: string) => st.beats(pid).find((x) => x.attrs.template_key === k)?.element.id as string | undefined;
  const advances = (from: string, to: string) => brain.link(pid, { fromId: from, toId: to, relation: 'advances' as never });
  const card = (title: string, k: string, f: Record<string, string>, lines: string[], depth?: [string, string]) => {
    const cd = st.addCard(pid, { title, beatId: beat(k) ?? null });
    for (const [key, v] of Object.entries(f)) say(cd.id as string, key, v);
    if (depth) brain.updateElement(cd.id as string, { attrs: { depth_start: depth[0], depth_end: depth[1] } });
    for (const l of lines) advances(cd.id as string, l);
    return cd.id as string;
  };
  const lamp = card('The lamp at dusk', 'opening_image', { purpose: 'Show Marisol alone, keeping a light no one needs her to keep.', value_start: 'Trust +', value_end: 'Trust +', stake: 'Marisol believing her life on the island is enough' }, [a], ['The Positive', 'The Positive']);
  const empty = card('The Empty Boat', 'catalyst', { purpose: 'The boat comes home, and someone sent it.', value_start: 'Trust +', value_end: 'Trust: doubt -', stake: 'Marisol knowing the truth about the harbor', objective: 'Find out whose boat it is.', conflict: 'It cannot be Eli\'s, and it is.', outcome: 'Eli\'s knife on the thwart.' }, [a], ['The Positive', 'The Contrary']);
  const harbor = card('Cyrus at the harbor office', 'debate', { purpose: 'Marisol takes the news to the one man she trusts, and he lies.', value_start: 'Trust in Cyrus +', value_end: 'Trust: doubt -', stake: 'Marisol trusting Cyrus' }, [a, c], ['The Positive', 'The Contrary']);
  card('The new doctor', 'b_story', { purpose: 'Ana Ruiz treats Marisol\'s cut hand and does not let her leave without a second appointment.', value_start: 'Love -', value_end: 'Love +' }, [b]);
  card('The logbook', 'all_is_lost', { purpose: 'The missing ledger page, in Cyrus\'s handwriting.', value_start: 'Trust: doubt -', value_end: 'Trust: betrayal -' }, [a, c], ['The Contrary', 'The Contradictory']);
  card('The harbor inquest', 'break_into_three', { purpose: 'Fourteen days after the boat, the inquest. Marisol speaks.', value_start: 'Trust in Cyrus -', value_end: 'Trust in Cyrus -' }, [a, c]);

  // The pages
  const ch1 = ms.addChapter(pid, 'The Lamp at Dusk') as { id: string };
  const s1 = ms.addScene(ch1.id, { title: 'The lamp at dusk', text: CH1_S1, reason: 'practice book' }) as { id: string };
  const s2 = ms.addScene(ch1.id, { title: 'The Empty Boat', text: CH1_S2, reason: 'practice book' }) as { id: string };
  const ch2 = ms.addChapter(pid, 'The Harbor Office', ch1.id) as { id: string };
  const s3 = ms.addScene(ch2.id, { title: 'Cyrus at the harbor office', text: CH2_S1, reason: 'practice book' }) as { id: string };
  for (const [s, plan, where] of [[s1, lamp, light], [s2, empty, light], [s3, harbor, office]] as const) {
    ms.updateSceneMeta(s.id, { povElementId: marisol, planElementId: plan, status: 'first_draft' });
    say(plan, 'location', where);
  }
  void eli; void ana; void boat;
  // Something still open, so Choices Ahead and Loose Ends have something to show.
  brain.capture(pid, 'Who tied the boat up in the cove?', { kind: 'question' });
  brain.capture(pid, 'What if Cyrus\'s son was on the water that night too?', { kind: 'idea' });
  return { projectId: pid };
}
