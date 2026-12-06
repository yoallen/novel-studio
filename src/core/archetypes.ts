// Three lenses on a character, side by side, all optional and all in our own words:
// the job they do in the plot (the Hero's Journey roles, as Christopher Vogler names them after Joseph Campbell),
// who they are at heart (the twelve archetypes, after Carl Jung and Carol S. Pearson), and the Enneagram, a
// personality lens built on fear and desire, with the way a type moves under stress and in growth.
// Pairings give questions, never verdicts.

export const STORY_ROLES = [
  { name: 'Hero', job: 'Carries the story and changes the most. The reader goes where they go.' },
  { name: 'Mentor', job: 'Gives the hero something they need: a gift, a skill, courage. Often leaves or dies so the hero must stand alone.' },
  { name: 'Threshold Guardian', job: 'Blocks the way at a crossing, to test whether the hero is ready.' },
  { name: 'Herald', job: 'Brings the call to change: a letter, a stranger, a storm.' },
  { name: 'Shapeshifter', job: 'Changes face, so the hero (and the reader) cannot tell whose side they are on.' },
  { name: 'Shadow', job: 'The force against the hero, often a dark mirror of what the hero could become.' },
  { name: 'Ally', job: 'Walks beside the hero: a friend, a sidekick, a voice of reason.' },
  { name: 'Trickster', job: 'Brings mischief and laughter, and punctures anyone too sure of themselves.' },
] as const;

export const ARCHETYPES = [
  { name: 'The Innocent', wants: 'to be safe and good', fears: 'doing wrong and being punished', gift: 'faith and hope', shadow: 'denial' },
  { name: 'The Everyman', wants: 'to belong', fears: 'being left out or standing out', gift: 'realism and empathy', shadow: 'losing themselves to fit in' },
  { name: 'The Hero', wants: 'to prove their worth by brave action', fears: 'weakness', gift: 'courage', shadow: 'arrogance and always needing a fight' },
  { name: 'The Caregiver', wants: 'to protect and care for others', fears: 'selfishness and ingratitude', gift: 'generosity', shadow: 'martyrdom' },
  { name: 'The Explorer', wants: 'freedom, and to find themselves out in the world', fears: 'being trapped', gift: 'independence', shadow: 'never settling anywhere' },
  { name: 'The Rebel', wants: 'to overturn what is not working', fears: 'powerlessness', gift: 'radical freedom', shadow: 'destruction for its own sake' },
  { name: 'The Lover', wants: 'intimacy and connection', fears: 'being alone and unwanted', gift: 'passion and devotion', shadow: 'losing themselves in another' },
  { name: 'The Creator', wants: 'to make something that lasts', fears: 'a mediocre vision, or none', gift: 'imagination', shadow: 'perfectionism' },
  { name: 'The Jester', wants: 'to live in the moment and enjoy it', fears: 'boredom', gift: 'joy', shadow: 'wasting life on the trivial' },
  { name: 'The Sage', wants: 'the truth', fears: 'being fooled, or ignorance', gift: 'wisdom', shadow: 'studying life instead of living it' },
  { name: 'The Magician', wants: 'to make dreams real, to transform things', fears: 'unintended harm', gift: 'finding a way where there was none', shadow: 'manipulation' },
  { name: 'The Ruler', wants: 'control, and order that lasts', fears: 'chaos and being overthrown', gift: 'responsibility and leadership', shadow: 'tyranny' },
] as const;

/** Each type's names are ours. Stress and growth are the directions the Enneagram draws between types. */
export const ENNEAGRAM = [
  { n: 1, name: 'Doing It Right', wants: 'to be good and right', fears: 'being corrupt or wrong', stress: 4, growth: 7 },
  { n: 2, name: 'Being Needed', wants: 'to be loved', fears: 'being unwanted', stress: 8, growth: 4 },
  { n: 3, name: 'Shining', wants: 'to be valued for what they achieve', fears: 'being worthless', stress: 9, growth: 6 },
  { n: 4, name: 'Being Unique', wants: 'to find who they truly are', fears: 'having no identity of their own', stress: 2, growth: 1 },
  { n: 5, name: 'Understanding', wants: 'to be capable and know enough', fears: 'being helpless or overwhelmed', stress: 7, growth: 8 },
  { n: 6, name: 'Staying Safe', wants: 'security and someone to trust', fears: 'being left without support', stress: 3, growth: 9 },
  { n: 7, name: 'Keeping Free', wants: 'to be satisfied and free', fears: 'being trapped in pain or lack', stress: 1, growth: 5 },
  { n: 8, name: 'Staying Strong', wants: 'to protect themselves and stay in control', fears: 'being harmed or controlled by others', stress: 5, growth: 2 },
  { n: 9, name: 'Keeping the Peace', wants: 'peace inside and out', fears: 'loss and separation', stress: 6, growth: 3 },
] as const;

export const ennLabel = (n: number) => `Type ${n}, ${ENNEAGRAM[n - 1]!.name}`;
export const ROLE_SUGGESTIONS = STORY_ROLES.map((r) => r.name);
export const ARCHETYPE_SUGGESTIONS = ARCHETYPES.map((a) => a.name);
export const ENNEAGRAM_SUGGESTIONS = ENNEAGRAM.map((e) => ennLabel(e.n));

export function readArchetype(v: string) { const t = v.toLowerCase(); return ARCHETYPES.find((a) => t.includes(a.name.slice(4).toLowerCase())) ?? null; }
export function readEnneagram(v: string) { const m = /\b([1-9])\b/.exec(v); return m ? ENNEAGRAM[Number(m[1]) - 1]! : null; }
export function readRoles(values: string[]) { const t = values.join(' ').toLowerCase(); return STORY_ROLES.filter((r) => t.includes(r.name.toLowerCase())).map((r) => r.name); }

export interface CastMember { id: string; title: string; roles: string[]; archetype: (typeof ARCHETYPES)[number] | null; enneagram: (typeof ENNEAGRAM)[number] | null }

/** What one character's lenses suggest about their arc: which way pressure pushes them, and which way growth pulls. */
export function arcQuestion(c: CastMember) {
  if (!c.enneagram) return null;
  const s = ENNEAGRAM[c.enneagram.stress - 1]!, g = ENNEAGRAM[c.enneagram.growth - 1]!;
  return `Under pressure, ${c.title} slides toward ${ennLabel(s.n)}: fearing ${s.fears}. Growing, ${c.title} reaches toward ${ennLabel(g.n)}: wanting ${g.wants}. Which way does your story push ${c.title}, and in which scene?`;
}

/** Questions for two characters, from what each wants and fears. Questions, never verdicts. */
export function pairQuestions(a: CastMember, b: CastMember): string[] {
  const out: string[] = [];
  if (a.archetype && b.archetype) {
    out.push(`${a.title} (${a.archetype.name.slice(4)}) wants ${a.archetype.wants}; ${b.title} (${b.archetype.name.slice(4)}) fears ${b.archetype.fears}. What if getting what ${a.title} wants is exactly what ${b.title} fears most?`);
    if (a.archetype.name !== b.archetype.name) out.push(`${a.title}'s gift is ${a.archetype.gift}; ${b.title}'s shadow is ${b.archetype.shadow}. When does ${a.title}'s gift draw out ${b.title}'s shadow, or heal it?`);
  }
  if (a.enneagram && b.enneagram) out.push(`${a.title} fears ${a.enneagram.fears}; ${b.title} wants ${b.enneagram.wants}. What does ${b.title} do, wanting that, that makes ${a.title}'s fear come true?`);
  if (a.roles.includes('Mentor') && b.roles.includes('Hero')) out.push(`What does ${a.title} give ${b.title} that ${b.title} cannot get anywhere else, and what does it cost ${a.title} to give it?`);
  if (a.roles.includes('Shapeshifter')) out.push(`When does ${b.title} first wonder whose side ${a.title} is on, and what makes them wonder?`);
  if (a.roles.includes('Shadow') && b.roles.includes('Hero')) out.push(`In what way is ${a.title} the person ${b.title} could become, if ${b.title} chose differently?`);
  return out;
}
