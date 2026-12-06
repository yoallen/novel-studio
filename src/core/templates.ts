// Built-in field templates for story elements. Every field is optional (R-A-069, R-A-074): fields are
// offered as places to put what she knows, and lens questions are prompts, never requirements.
// The author can add her own kinds and fields per novel (R-A-109); they merge with these.
// Private fields are off-page writing aids and never leave the program in manuscript exports (R-A-070).
import { forEdition } from '../editionText.js';
import { ROLE_SUGGESTIONS, ARCHETYPE_SUGGESTIONS, ENNEAGRAM_SUGGESTIONS } from './archetypes.js';

export interface FieldDef {
  field: string;
  label: string;
  group: string;
  prompt?: string;
  multi?: boolean;      // several decided values can stand together (e.g. Ingermanson values)
  private?: boolean;    // writing aid, never exported as a story fact
  timed?: boolean;      // offers "when is this true" (backstory, start of story, during the story, not decided)
  identity?: boolean;   // shows "Not yet specified" and is never inferred (R-A-071)
  suggestions?: string[]; // words she can tap to fill in; she can always write her own
  custom?: boolean;
  own?: boolean;         // added by her to one element only
}

export const TIMING = [
  { key: 'backstory', label: 'Before the Story' },
  { key: 'story_start', label: 'True When the Story Opens' },
  { key: 'in_story', label: 'Happens During the Story' },
  { key: 'unknown', label: 'Timing Not Decided' },
] as const;

// Prompts are read for this edition (Mosaic & Ink never mentions the Sounding Board).
/** Every group name the program itself gives fields. Shown in title case; her own group names are shown as she wrote them. */
export const BUILT_IN_GROUPS = new Set<string>(['My fields', 'Other']);
const f = (group: string, field: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => (BUILT_IN_GROUPS.add(group), { group, field, label, ...extra, ...(extra.prompt ? { prompt: forEdition(extra.prompt) } : {}) });

const CHARACTER: FieldDef[] = [
  f('Role in the story', 'role', 'Role', { prompt: 'Co-lead, B-story lead, hidden engine, supporting, narrator, secret-keeper…' }),
  f('Role in the story', 'essence', 'Who They Are', { prompt: 'In a sentence or two, who this person is.' }),
  f('Role in the story', 'importance', 'Narrative Importance', { prompt: 'Main, supporting or minor. Depth is judged against this, never against how many fields are filled.' }),
  f('Role in the story', 'narrates', 'Narrates?', { prompt: 'Whether and how this character narrates (viewpoint, grammatical person).' }),
  f('Role in the story', 'pov_withheld_until', 'Viewpoint Withheld Until', { prompt: 'For a secret keeper: the beat or moment before which we never get inside their head.' }),
  f('Role in the story', 'stakes', 'What They Stand to Lose', { prompt: 'If they fail, what is gone for good?' }),
  f('Role in the story', 'last_page', 'Last Page, in One Line', { prompt: 'If you wrote this character\'s last page in one line, who are they now?' }),

  f('Ingermanson', 'storyline', 'Their Storyline in One Sentence', { prompt: 'Their whole journey through the book, in one sentence.' }),
  f('Ingermanson', 'their_story', 'The Story as They Tell It', { prompt: 'A page in their own voice: the book as this character lived it.' }),
  f('Ingermanson', 'goal', 'Goal', { prompt: 'Concrete and reachable. What would winning look like?' }),
  f('Ingermanson', 'ambition', 'Ambition', { prompt: 'The abstract hunger underneath the goal. The gap between them is where the truest choices come from.' }),
  f('Ingermanson', 'values', 'Values', { multi: true, prompt: 'Finish "Nothing is more important than ___" as many ways as you can. The two or three that conflict are the engine.' }),
  f('Ingermanson', 'conflict', 'Conflict', { prompt: 'What blocks the goal?' }),
  f('Ingermanson', 'epiphany', 'Epiphany', { prompt: 'What do they learn?' }),

  f('Forces of antagonism', 'core_value', 'The Value They Live By', { prompt: 'The value under pressure in their own story.' }),
  f('Forces of antagonism', 'force_inner', 'Inner Force', { prompt: 'What inside them works against them?' }),
  f('Forces of antagonism', 'force_personal', 'Personal Force', { prompt: 'Who close to them works against them?' }),
  f('Forces of antagonism', 'force_extra_personal', 'Extra-Personal Force', { prompt: 'What in the wider world works against them?' }),
  f('Forces of antagonism', 'negation_of_negation', 'The Worst Form of Their Value', { prompt: 'Their value at its darkest, set for this book\'s tone.' }),

  // Identity is always in her own words. Suggestions are a convenience, never a list to choose from.
  f('Identity', 'gender', 'Gender Identity', { identity: true, prompt: 'In your own words. Used for checks such as the Bechdel test; never assumed from a name.', suggestions: ['Woman', 'Man', 'Nonbinary', 'Trans woman', 'Trans man', 'Genderqueer', 'Genderfluid', 'Agender', 'Two-Spirit', 'Questioning'] }),
  f('Identity', 'pronouns', 'Pronouns', { identity: true, timed: true, suggestions: ['she/her', 'he/him', 'they/them', 'she/they', 'he/they', 'ze/zir', 'xe/xem', 'any pronouns', 'name only'] }),
  f('Identity', 'orientation', 'Sexual Orientation', { identity: true, timed: true, prompt: 'Only if it matters to who they are or to the story. Leaving it unsaid is a choice too.', suggestions: ['Straight', 'Gay', 'Lesbian', 'Bisexual', 'Pansexual', 'Asexual', 'Demisexual', 'Queer', 'Questioning'] }),
  f('Identity', 'romantic_orientation', 'Romantic Orientation, If It Differs', { identity: true, suggestions: ['Aromantic', 'Biromantic', 'Panromantic', 'Homoromantic', 'Heteroromantic', 'Demiromantic'] }),
  f('Identity', 'sex_characteristics', 'Intersex or Sex Characteristics, If It Matters', { identity: true, suggestions: ['Intersex'] }),
  f('Identity', 'ethnicity', 'Race or Ethnicity', { identity: true }),
  f('Identity', 'heritage', 'Heritage, Nationality and Roots', { identity: true, prompt: 'Where their people are from, where they were raised, what they call home.' }),
  f('Identity', 'age', 'Age', { identity: true, timed: true }),
  f('Beyond human', 'being', 'Kind of Being', { prompt: 'Connect them to its record (is a) for everything their kind shares.' }),
  f('Beyond human', 'powers', 'Their Own Powers or Abilities', { multi: true }),
  f('Beyond human', 'own_limits', 'Their Own Limits and Weaknesses', { multi: true }),
  f('Identity', 'born', 'Year Born', { prompt: 'With a year on each scene, the program works out their age everywhere.' }),
  f('Identity', 'fixed_age', 'Age, If It Never Changes', { prompt: 'For a younger self who stays eight, a ghost, or anyone outside time.' }),
  f('Identity', 'religion', 'Faith or Religion', { identity: true }),
  f('Identity', 'culture', 'Culture and Community', { identity: true }),
  f('Identity', 'disability', 'Disability, Chronic Illness or Neurodivergence', { identity: true, timed: true, prompt: 'How it shapes their days, in their terms. Never a plot device by default.' }),
  f('Identity', 'occupation', 'Work', { identity: true, timed: true }),
  f('Identity', 'family', 'Family', { identity: true, timed: true }),

  f('Appearance', 'appearance', 'The Overall Look', { identity: true, prompt: 'What someone notices first, from across a room.' }),
  f('Appearance', 'skin', 'Skin Tone', { identity: true, prompt: 'In your own words: depth, undertone, how light finds it.' }),
  f('Appearance', 'hair', 'Hair', { identity: true, timed: true, prompt: 'Color, texture, length and how they wear it. Hair changes; mark when.' }),
  f('Appearance', 'eyes', 'Eyes', { identity: true }),
  f('Appearance', 'height', 'Height', { identity: true }),
  f('Appearance', 'build', 'Build and Body', { identity: true, timed: true }),
  f('Appearance', 'features', 'Distinctive Features', { identity: true, multi: true, prompt: 'Scars, tattoos, birthmarks, glasses, a gap in the teeth.' }),
  f('Appearance', 'dress', 'How They Dress', { timed: true }),

  f('Language and voice', 'languages', 'Languages They Speak', { identity: true, multi: true, prompt: 'And how well: native, fluent, conversational, a few phrases.' }),
  f('Language and voice', 'accent', 'Accent and How They Sound', { identity: true, prompt: 'Rhythm and word choice carry a voice better than spelled-out dialect.' }),
  f('Language and voice', 'speech', 'Sayings and Verbal Habits', { multi: true }),

  f('Physical', 'physical', 'Physical Notes', { multi: true, timed: true, prompt: 'Health, energy, how they move.' }),
  f('Personality', 'temperament', 'Temperament'),
  f('Personality', 'humor', 'Humor', { prompt: 'What makes them funny, and what do they find funny?' }),
  f('Personality', 'habits', 'Habits and Props', { multi: true, prompt: 'Make sure each habit belongs to the right character.' }),
  f('Personality', 'strengths', 'Strengths'),
  f('Personality', 'weaknesses', 'Weaknesses'),
  f('Environmental', 'home', 'Home and Neighborhood', { timed: true }),
  f('Environmental', 'history', 'History', { multi: true, timed: true }),
  f('Psychological', 'fears', 'Fears'),
  f('Psychological', 'wounds', 'Wounds', { timed: true }),
  f('Psychological', 'desires', 'Desires'),
  f('Psychological', 'beliefs', 'Beliefs'),

  f('Wound and its fallout', 'wound_event', 'The Wounding Event', { timed: true, prompt: 'What happened, and how old they were. Weiland calls this the Ghost.' }),
  f('Wound and its fallout', 'wound_belief', 'What They Came to Believe Because of It'),
  f('Wound and its fallout', 'wound_fear', 'What They Fear Will Happen Again'),
  f('Wound and its fallout', 'wound_guards', 'What They Avoid or Guard Against Now', { multi: true }),
  f('Wound and its fallout', 'wound_behaviors', 'How It Shows in What They Do', { multi: true }),
  f('Wound and its fallout', 'wound_triggers', 'What Sets It Off', { multi: true }),
  f('Traits and flaws', 'positive_traits', 'Positive Traits', { multi: true, prompt: 'Where each one came from, and how it shows without being named.' }),
  f('Traits and flaws', 'flaws', 'Flaws', { multi: true, prompt: 'What each one protects them from, and what it costs.' }),
  f('Depth lenses', 'motivation_conscious', 'What They Think They Want', { prompt: 'What does this person want beyond their plot function?' }),
  f('Depth lenses', 'motivation_unconscious', 'What Drives Them Underneath'),
  f('Depth lenses', 'under_pressure', 'Under Pressure', { prompt: 'How do they behave under pressure, uncertainty, success and failure?' }),
  f('Depth lenses', 'comic_engine', 'Comic Engine', { prompt: 'What reliably makes them funny on the page?' }),
  f('Depth lenses', 'voice', 'Voice', { prompt: 'Vocabulary, rhythm, what they notice, how they joke. Never dialect as a shortcut.' }),
  f('Depth lenses', 'with_others', 'With Different People', { multi: true, prompt: 'How do they act with a rival, an ally, family, a stranger?' }),
  f('Depth lenses', 'agency', 'Agency', { prompt: 'What do they make happen, rather than react to?' }),

  f('Contradiction layers', 'public_identity', 'Public Identity'),
  f('Contradiction layers', 'private_identity', 'Private Identity'),
  f('Contradiction layers', 'demonstrated_behavior', 'What They Do'),
  f('Contradiction layers', 'underlying_motivation', 'Why They Really Do It'),

  f('Comparisons', 'comparisons', 'Like…', { multi: true, prompt: 'A person or character whose qualities you are borrowing. Note which qualities, so it never becomes a literal copy.' }),

  // Three lenses, all optional: the job in the plot, who they are at heart, and the Enneagram (src/core/archetypes.ts).
  f('Archetypes and personality', 'story_roles', 'Story Roles', { multi: true, suggestions: ROLE_SUGGESTIONS, prompt: 'The job they do in the plot, from the Hero\u2019s Journey. One character can wear several, and change masks as the story goes.' }),
  f('Archetypes and personality', 'archetype', 'Archetype', { suggestions: ARCHETYPE_SUGGESTIONS, prompt: 'Who they are at heart: one of the twelve archetypes, each with its own want, fear, gift and shadow.' }),
  f('Archetypes and personality', 'enneagram', 'Enneagram Type', { suggestions: ENNEAGRAM_SUGGESTIONS, prompt: 'The fear and desire under everything they do. Under pressure a type slides toward another; growing, it reaches toward a third.' }),

  f('Writing aids (private)', 'tuning_fork', 'Casting Tuning Fork', { private: true, prompt: 'An actor whose voice and tempo help you write them. Never a description of the character.' }),
  f('Writing aids (private)', 'theme_music', 'Theme Music', { private: true }),
  f('Writing aids (private)', 'playlist', 'Playlist', { private: true, multi: true }),

  // Kept last: facts that came in without a place of their own, or that fit nowhere else.
  f('Other facts', 'facts', 'Other Facts About Them', { multi: true }),
];

const ARC: FieldDef[] = [
  f('Arc', 'arc_value', 'Value This Arc Is About', { prompt: 'One character can carry more than one arc, each on a different value.' }),
  f('Arc', 'arc_type', 'Arc Type', { prompt: 'Positive Change, Flat, Negative, or not decided.', suggestions: ['Positive Change', 'Flat', 'Negative Change', 'Not decided yet'] }),
  f('Weiland Arc', 'ghost', 'Ghost', { timed: true, prompt: 'The formative experience that explains the Lie. It need not be tragic, but it must be personal and convincing.' }),
  f('Weiland Arc', 'lie', 'Lie', { prompt: 'The false belief that once felt protective.' }),
  f('Weiland Arc', 'want', 'Want', { prompt: 'What the Lie makes them chase.' }),
  f('Weiland Arc', 'need', 'Need', { prompt: 'The Truth that would heal them, usually the opposite of the Want.' }),
  f('Weiland Arc', 'truth', 'Truth'),
  f('Arc', 'key_tests', 'Key Tests and Turns', { multi: true }),
  f('Arc', 'final_state', 'Who They Are at the End'),
  f('Arc', 'unresolved', 'Still Unresolved', { multi: true }),
];

const RELATIONSHIP: FieldDef[] = [
  f('Where they stand', 'trust', 'Trust', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'respect', 'Respect', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'intimacy', 'Closeness', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'resentment', 'Resentment', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'dependence', 'Dependence', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'rivalry', 'Rivalry', { timed: true, prompt: 'A word or a short line, such as \"high, and slipping\". Mark when it is true.' }),
  f('Where they stand', 'power', 'Balance of Power', { timed: true, prompt: 'Who holds more, and what kind of power. A short line is enough.' }),
  f('Underneath', 'shared_need', 'What They Share Underneath'),
  f('Underneath', 'external_opposition', 'Opposition on the Surface'),
  f('Underneath', 'emotional_trajectory', 'Where the Relationship Is Really Going'),
  f('Underneath', 'hidden_influence', 'Hidden Influence'),
  f('Underneath', 'false_assumptions', 'False Assumptions', { multi: true }),
  f('Underneath', 'unequal_information', 'Who Knows What the Other Does Not', { multi: true }),
  f('Between them', 'their_names', 'What They Call Each Other', { multi: true, prompt: 'The names nobody else uses, such as Tabs and Tee.' }),
  f('Between them', 'private_words', 'Words Only They Share', { multi: true, prompt: 'Their private language: the word, and what it means to them.' }),
];

const PLACE: FieldDef[] = [
  f('Place', 'description', 'What It Is Like'),
  f('Place', 'atmosphere', 'Atmosphere'),
  f('Place', 'season', 'Season', { timed: true, prompt: 'The season we see it in. If it changes, add each one and mark when it is true.' }),
  f('Place', 'who_is_here', 'Who Is Usually Here', { multi: true }),
  f('Place', 'details', 'Details to Reuse', { multi: true, prompt: 'A cracked step, a smell, a sound. Small things you can bring back.' }),
  f('Place', 'means', 'What It Means to the Story', { prompt: 'Why the story happens here and not somewhere else.' }),
  f('Settlement', 'governs', 'Who Governs, and How'),
  f('Settlement', 'economy', 'How People Earn a Living'),
  f('Settlement', 'water_food', 'Water and Food'),
  f('Settlement', 'roads_power', 'Roads, Travel and Power', { prompt: 'How people and goods move, and what keeps the lights (or fires) on.' }),
  f('Settlement', 'defense', 'Defenses'),
  f('Settlement', 'districts', 'Neighborhoods and Districts', { multi: true }),
  f('Settlement', 'rich_poor', 'Who is rich and who is poor, and where each lives'),
  f('Settlement', 'population', 'Who Lives Here, and How Many'),
  f('Settlement', 'senses', 'What It Sounds and Smells Like'),
  f('Between worlds', 'which_world', 'Which World This Place Is In', { prompt: 'Our world, the hidden one inside it, or a world of its own.' }),
  f('Between worlds', 'crossings', 'Doorways and Crossing Points', { multi: true }),
  f('Between worlds', 'crossing_rules', 'The Rules for Crossing, and What It Costs'),
];

const EVENT: FieldDef[] = [
  f('What it does', 'function', 'What It Must Accomplish', { prompt: 'The dramatic job. This can be decided while how it happens stays open.' }),
  f('How it happens', 'execution', 'How It Could Happen', { prompt: 'Executions can sit side by side as possibilities until you choose one.' }),
  f('When', 'story_time', 'When It Happens in the Story'),
  f('Truth and knowledge', 'truth', 'What Actually Happened'),
  f('Truth and knowledge', 'who_knows', 'Who Knows, and When', { multi: true }),
  f('Truth and knowledge', 'reader_knows', 'What the Reader Knows or Suspects'),
  f('Truth and knowledge', 'layer', 'Visible or Hidden Story'),
];

const CLUE: FieldDef[] = [
  f('Clue', 'truth', 'What It Really Means'),
  f('Clue', 'significant', 'Significant Enough That It Must Pay Off?', { prompt: 'Not every detail needs to pay off. Mark the ones that do.', suggestions: ['Yes, it must pay off', 'No, it is texture', 'Not sure yet'] }),
  f('Clue', 'planted', 'Where It Is Planted', { multi: true }),
  f('Clue', 'paid_off', 'Where It Pays Off', { multi: true }),
  f('Clue', 'misread_as', 'What It Is Mistaken For'),
  f('Red herring', 'red_herring', 'Is This a Red Herring?', { prompt: 'A false trail on purpose.', suggestions: ['Yes', 'No'] }),
  f('Red herring', 'hides', 'What It Draws Attention Away From'),
];

const LINE: FieldDef[] = [
  f('The line', 'speaker', 'Said by (In the Story)'),
  f('The line', 'delivery', 'How It Is Delivered', { prompt: 'Emphasis, timing, physical business.' }),
  f('Where it goes', 'placement', 'Where It Might Go', { multi: true, prompt: 'Keeping a line does not place it. Candidates can sit side by side.' }),
];

const QUESTION: FieldDef[] = [
  f('Thinking it through', 'candidate_answer', 'Possible Answers', { multi: true }),
  f('Thinking it through', 'assumption', 'Assumptions Behind It', { multi: true }),
  f('Thinking it through', 'answer', 'Answer'),
];

const IDEA: FieldDef[] = [
  f('Thinking it through', 'what_it_changes', 'What It Might Change', { multi: true }),
  f('Thinking it through', 'where_it_fits', 'Where It Might Fit', { multi: true }),
];

const BEAT: FieldDef[] = [
  f('In this book', 'function', 'What This Beat Does in This Book', { prompt: 'The turn it must deliver. This can be decided while the event stays open.' }),
  f('In this book', 'event', 'What It Is (Your Plan)', { prompt: 'What happens here in this novel.' }),
  f('In this book', 'execution', 'How It Could Happen', { multi: true, prompt: 'Executions can sit side by side until you choose.' }),
  f('In this book', 'example', 'One Way It Could Be Done', { multi: true, prompt: 'Examples are never decisions.' }),
  f('In this book', 'classification', 'Disaster, Discovery or Win', { prompt: 'A disaster is a reversal, never a win. Finding is not winning.' }),
  f('In this book', 'caused_by_hero', 'Caused by the Hero\'s Own Efforts?'),
  f('In this book', 'scene_type', 'Scene Type', { prompt: 'Single-scene (one scene or one chapter) or multi-scene (several scenes or chapters).' }),
  f('On the board', 'theme_line', 'The Line That States the Theme'),
  f('On the board', 'home', 'Home', { prompt: 'The hero at home before the story changes it: who they live with, how it feels.' }),
  f('On the board', 'work', 'Work', { prompt: 'The hero at work, or at whatever fills their days.' }),
  f('On the board', 'play', 'Play', { prompt: 'The hero at play: what they do for fun, or what they gave up.' }),
  f('On the board', 'things_to_fix', 'Six Things That Need Fixing', { multi: true, prompt: 'Flaws or problems in the hero\'s life, shown in the Setup. Each one gets paid off or fixed later in the book. Add them one at a time.' }),
  f('On the board', 'debate_question', 'The Debate Question'),
  f('On the board', 'want', "The Hero's WANT"), f('On the board', 'need', "The Hero's NEED"),
  f('On the board', 'polarity', 'False Victory or False Defeat'),
  f('On the board', 'whiff_of_death', 'Whiff of Death'),
  f('On the board', 'final_change', 'Hero Is Changed, or Rejects Change'),
];

/** Which board fields each of her beats carries (R-C-018). */
export const BEAT_BOARD_FIELDS: Record<string, string[]> = {
  theme_stated: ['theme_line'], setup: ['home', 'work', 'play', 'things_to_fix'], debate: ['debate_question'], break_into_two: ['want'],
  midpoint: ['polarity'], all_is_lost: ['polarity', 'whiff_of_death'], break_into_three: ['need'], final_image: ['final_change'],
};

const SCENE_IDEA: FieldDef[] = [
  f('The idea', 'spark', 'The Idea', { prompt: 'A line or a paragraph: the moment, the image, the question. No fields to fill, no place to choose.' }),
];

const SCENE_PLAN: FieldDef[] = [
  f('The scene', 'idea', 'The Idea It Grew From', { prompt: 'The scene idea this card began as, in your words.' }),
  f('The scene', 'purpose', 'What This Scene Must Do'),
  f('The scene', 'objective', "The Viewpoint Character's Objective"),
  f('The scene', 'conflict', 'The Conflict', { prompt: 'Who is up against whom: the players, what each wants, what is in the way, and who wins.' }),
  f('The scene', 'outcome', 'Intended Outcome or Change'),
  f('The scene', 'stake', "What's at Stake in This Scene", { prompt: 'What this scene puts at risk for the viewpoint character. The Opening Value and the Ending Value ride on it. For example: Marisol knowing the truth about the harbor.' }),
  f('The scene', 'value_start', 'Opening Value', { prompt: 'Where the stake stands as the scene opens, and whether it stands well (+) or badly (-). For example: Curious, +.' }),
  f('The scene', 'value_end', 'Ending Value', { prompt: 'Where the same stake stands when the scene ends. A scene turns when the charge changes: a + that ends -, or a - that ends +. For example: Shut out, -.' }),
  f('The turn', 'turning_point', 'What Turns It', { prompt: 'McKee: every scene turns on an action or a revelation. Name the moment the value at stake changes charge.' }),
  f('The turn', 'turn_kind', 'Action or Revelation', { suggestions: ['Action', 'Revelation'], prompt: 'An action is something a character does. A revelation is something a character learns. McKee warns against turning too many scenes the same way.' }),
  f('The turn', 'expected', 'What They Expected', { prompt: 'What the viewpoint character believed their action would bring.' }),
  f('The turn', 'gap', 'What Happened Instead (The Gap)', { prompt: "McKee's gap: the space between what the character expected and what the world actually did. A real turn opens one, and the character must reach deeper to cross it." }),
  f('Around it', 'how_we_got_here', 'How We Got Here'),
  f('Around it', 'what_must_follow', 'What Must Follow'),
  f('Around it', 'story_time', 'When (Story Time)'),
  f('Around it', 'location', 'Where'),
  f('Around it', 'classification', 'Disaster, Discovery or Win'),
  f('Story time', 'story_day', 'Day in the Story', { prompt: 'A number on your story clock, such as day 3 of the feud.' }),
  f('Story time', 'story_date', 'Date'),
  f('Story time', 'story_year', 'Year', { prompt: 'The year this scene happens. With birth years on characters, it gives everyone\'s age here.' }),
  f('Story time', 'time_of_day', 'Time of Day'),
  f('Story time', 'elapsed', 'Time Since the Previous Scene'),
  f('Atmosphere', 'season', 'Season'),
  f('Atmosphere', 'weather', 'Weather'),
  f('Atmosphere', 'physical_atmosphere', 'Physical Atmosphere'),
  f('Atmosphere', 'emotional_atmosphere', 'Emotional Atmosphere'),
  f('Atmosphere', 'sensory', 'Sensory Details', { multi: true }),
  f('Atmosphere', 'consequence', 'What the Setting Does to the Plot', { prompt: 'Mud after rain, heat that intensifies a smell, darkness that limits who can see.' }),
  f('What the reader knows', 'reader_suspects', 'What the reader suspects by the end of this scene'),
  f('What the reader knows', 'layer', 'Visible or Hidden Story', { prompt: 'Visible: what the viewpoint characters believe is happening. Hidden: what is actually happening.' }),
  f('Scene and sequel', 'scene_kind', 'Scene or Sequel', { prompt: 'A scene: goal, conflict, disaster. A sequel: reaction, dilemma, decision. The decision becomes the next scene\'s goal.' }),
  f('Scene and sequel', 'reaction', 'Reaction'),
  f('Scene and sequel', 'dilemma', 'Dilemma'),
  f('Scene and sequel', 'decision', 'Decision', { prompt: 'This becomes the goal of the next scene.' }),
  f('Emotion on the page', 'pov_emotion', "The Viewpoint Character's Main Emotion Here"),
  f('Emotion on the page', 'outward_signals', 'What the Body Shows', { multi: true, prompt: 'Gestures, posture, voice, actions.' }),
  f('Emotion on the page', 'inner_sensations', 'What They Feel Inside', { multi: true }),
  f('Emotion on the page', 'mental_responses', 'What Their Thoughts Do', { multi: true }),
  f('Emotion on the page', 'hidden_emotion', 'What They Try to Hide, and What Leaks Out'),
  f('Narrator and truth', 'narrator_believes', 'What the Narrator Believes Here'),
  f('Who tells it', 'apparent_narrator', 'Who Seems to Be Telling This'),
  f('Who tells it', 'true_narrator', 'Who Is Really Telling It', { prompt: 'A chapter told through someone else\'s memory of a person. The reader learns the difference when you decide.' }),
  f('Who tells it', 'revealed_at', 'Where the Reader Finds Out'),
  f('Narrator and truth', 'actually_true', 'What Is Actually True', { prompt: 'The gap between these two is what the reader may or may not catch.' }),
  f('Timeline strand', 'timeline_strand', 'Which Timeline', { prompt: 'Then or now, the frame or the tale, or your own names for the strands.' }),
  f('Callbacks', 'callbacks', 'Callbacks and Running Gags Here', { multi: true, prompt: 'Name the gag. Each return should twist it a little further.' }),
  f('Reader response', 'reader_response', 'What You Want the Reader to Feel', { multi: true, suggestions: ['Profound', 'Funny', 'Relatable', 'Shocking'], prompt: 'The colored tab a reader would stick here, to find it again: purple for profound, pink for funny, yellow for relatable, green for shocking, or your own word. Narrative Zoom shows them chapter by chapter under Reader response.' }),
  f('Heat', 'heat_on_page', 'What Is on the Page', { prompt: 'How far the scene goes, so the heat stays consistent with the rest of the book.' }),
  f('Heat', 'heat_changes', 'What the Intimacy Changes Between Them', { prompt: 'Every intimate scene should move the relationship, not only the temperature.' }),
];

const SONG: FieldDef[] = [
  f('The song', 'artist', 'Artist'),
  f('The song', 'year', 'Year It Came Out'),
  f('The song', 'carries', 'What It Carries', { prompt: 'The feeling or memory this song holds in the story. Titles only, never lyrics.' }),
  f('The song', 'when_it_plays', 'When It Plays', { prompt: 'On a radio, in a memory, at the wedding, as a chapter title…' }),
];

const INTERVIEW: FieldDef[] = [
  f('Answer', 'answer', 'Their Answer, in Their Own Voice', { prompt: 'Answer as the character. Then say it out loud without looking.' }),
  f('Answer', 'said_aloud', 'Said Out Loud Without Looking?', { suggestions: ['Yes, it held', 'Not yet', 'It fell apart'] }),
];

const BEING: FieldDef[] = [
  f('The kind', 'what_they_are', 'What They Are'),
  f('The kind', 'origin', 'Where They Come From'),
  f('The kind', 'body_senses', 'Body and Senses', { prompt: 'What they see, hear or feel that humans cannot, and what they cannot.' }),
  f('The kind', 'lifespan', 'Lifespan'),
  f('The kind', 'abilities', 'Abilities', { multi: true }),
  f('The kind', 'limits', 'Limits and Weaknesses', { multi: true, prompt: 'Limits make better stories than powers. What can they never do?' }),
  f('Among others', 'see_humans', 'How They See Humans'),
  f('Among others', 'seen_by_humans', 'How Humans See Them'),
  f('Among others', 'among_them', 'How They Live Among Their Own'),
];

const MAGIC: FieldDef[] = [
  f('The power', 'source', 'Where It Comes From'),
  f('The power', 'who_can', 'Who Can Use It, and How They Learn'),
  f('The power', 'cost', 'What It Costs the One Who Uses It'),
  f('The power', 'never', 'What It Can Never Do', { multi: true, prompt: 'A magic system\'s limits make better stories than its powers. Readers enjoy a solution only when they understood the rules before it.' }),
  f('The power', 'misuse', 'What Happens When It Is Misused'),
  f('The power', 'signs', 'What It Looks, Sounds or Feels Like'),
  f('The power', 'known_by', 'Who Knows It Exists'),
];

const CULTURE: FieldDef[] = [
  f('The people', 'customs', 'Customs', { multi: true }),
  f('The people', 'values', 'What They Value Most', { multi: true }),
  f('The people', 'taboos', 'Taboos', { multi: true }),
  f('The people', 'food', 'Food and Drink'),
  f('The people', 'dress', 'Dress'),
  f('The people', 'celebrations', 'Celebrations and Rites', { multi: true }),
  f('The people', 'outsiders', 'How They Treat Outsiders'),
  f('The people', 'speech', 'Their Language and Way of Speaking'),
];

const FACTION: FieldDef[] = [
  f('The group', 'wants', 'What They Want'),
  f('The group', 'leader', 'Who Leads Them'),
  f('The group', 'controls', 'What They Control'),
  f('The group', 'power_over', 'Who they hold power over, and who holds power over them'),
  f('The group', 'methods', 'How They Get What They Want'),
  f('The group', 'secrets', 'What They Hide', { multi: true }),
];

const BELIEF: FieldDef[] = [
  f('The faith', 'gods', 'Gods, Spirits or Powers'),
  f('The faith', 'core', 'What Believers Hold True'),
  f('The faith', 'rituals', 'Rituals', { multi: true }),
  f('The faith', 'speaks_for', 'Who Speaks for It'),
  f('The faith', 'heresies', 'Heresies and Doubts', { multi: true }),
  f('The faith', 'daily_life', 'How It Shapes Daily Life'),
];

const LANGUAGE: FieldDef[] = [
  f('The language', 'sound', 'How It Sounds'),
  f('The language', 'names', 'Naming Patterns'),
  f('The language', 'words', 'Words and Their Meanings', { multi: true, prompt: 'One at a time: the word, then what it means.' }),
  f('The language', 'who_speaks', 'Who Speaks It, and How Well'),
];

const SOURCE: FieldDef[] = [
  f('The original', 'tradition', 'Where It Comes From', { prompt: 'The myth, tradition, culture or author.' }),
  f('The original', 'original', 'What Happens in the Original'),
  f('The original', 'public_domain', 'Is the Original in the Public Domain?', { suggestions: ['Yes', 'No', 'Not sure'] }),
  f('Your version', 'keeps', 'What You Keep', { multi: true }),
  f('Your version', 'changes', 'What You Change, and Why', { multi: true }),
  f('Your version', 'honoring', 'How You Honor the Source', { prompt: 'Especially for a living tradition or a culture not your own.' }),
];

const DOCUMENT: FieldDef[] = [
  f('The document', 'form', 'What Kind It Is', { suggestions: ['Diary', 'Letter', 'Lore', 'Epigraph', 'Transcript', 'Report', 'Scripture'] }),
  f('The document', 'written_by', 'Who Wrote It'),
  f('The document', 'when_written', 'When It Was Written'),
  f('The document', 'reveals', 'What It Reveals'),
  f('The document', 'reliable', 'Can It Be Trusted?'),
  f('The document', 'placement', 'Where It Appears in the Book'),
];

const ERA: FieldDef[] = [
  f('The era', 'span', 'When', { prompt: 'Years, an age, or "before the Breaking".' }),
  f('The era', 'what_happened', 'What Happened'),
  f('The era', 'legacy', 'What It Left That the Story Still Feels'),
  f('The era', 'who_remembers', 'Who Remembers It, and How', { multi: true }),
];

const STORYWORLD: FieldDef[] = [
  // The heart of the book first: the one sentence and the one paragraph.
  f('The core', 'logline', 'The One Sentence', { prompt: 'The whole book squeezed until only its central irony is left. About twenty-five words.' }),
  f('The core', 'paragraph', 'The One Paragraph', { prompt: 'Setup, three disasters, and the ending, one sentence each.' }),
  f('The core', 'synopsis_page', 'The One-Page Synopsis', { prompt: 'Each sentence of the one paragraph grown into a paragraph of its own.' }),
  f('The core', 'synopsis_long', 'The Longer Synopsis', { prompt: 'The one-page synopsis grown again: about four pages, the whole story told plainly.' }),
  f('The core', 'blurb', 'The Blurb', { prompt: 'The back cover: the hook, the trouble, the stakes and a question, never the ending. About 150 to 200 words.' }),
  f('The core', 'ending', 'How It Might End', { prompt: 'A guess is fine. Endings found early give the middle somewhere to go.' }),
  f('Moral premise', 'vice', 'The Vice', { prompt: '[Vice] leads to defeat…' }),
  f('Moral premise', 'virtue', 'The Virtue', { prompt: '…but [virtue] leads to success.' }),
  f('Moral premise', 'moral_premise', 'The Moral Premise, as One Sentence'),
  f('Controlling idea', 'controlling_idea', 'Controlling Idea', { prompt: 'McKee: the value and the cause that makes it change, in one sentence.' }),
  f('Time', 'era', 'Era or Year'), f('Time', 'season', 'Season'), f('Time', 'atmosphere_now', 'The Atmosphere Now'),
  f('Time', 'duration', 'How Long the Story Lasts', { prompt: 'A single week, a season, a year…' }), f('Time', 'day_counter', 'Name of Your Story Clock', { prompt: 'For example: day of the feud.' }),
  f('Viewpoint', 'pov_approach', 'Viewpoint Approach', { prompt: 'For example: alternating first person between two narrators.' }),
  f('Viewpoint', 'pov_rule', 'Viewpoint Rule', { prompt: 'One viewpoint per scene, one per chapter, or no rule.' }),
  f('Viewpoint', 'pov_person', 'Default Narrative Person'), f('Viewpoint', 'pov_tense', 'Default Tense'),
  f('Knowledge', 'hidden_truth', 'Does This Book Hide a Truth From the Reader?', { prompt: 'A reminder for you<!--ai--> and the Sounding Board<!--/ai-->. If yes, use Who knows what in Narrative Zoom to track what the reader suspects and the moves kept from them; it is always there.', suggestions: ['Yes', 'No'] }),
];

const HIDDEN_MOVE: FieldDef[] = [
  f('The move', 'when', 'When (Beat or Rough Point)'), f('The move', 'move', 'The Hidden Move'),
  f('The move', 'others_see', 'What the Others See, and How They Misread It'), f('The move', 'blame', 'Who Takes the Blame'),
];

const SET_PIECE: FieldDef[] = [
  f('Set piece', 'job', 'The Story Job It Performs'), f('Set piece', 'strands', 'Storylines It Moves', { multi: true }),
  f('Set piece', 'shape', 'One Card or a Sequence'),
];

const STORYLINE: FieldDef[] = [
  f('Storyline', 'letter', 'Letter (A, B, C…)', { prompt: 'Optional. The letter is its role, not its identity.' }),
  f('Storyline', 'story_type', 'Story Type', { prompt: 'Blake Snyder\'s story type for this thread. A book can carry a different one in each storyline.', suggestions: ['Monster in the House', 'Golden Fleece', 'Out of the Bottle', 'Dude with a Problem', 'Rites of Passage', 'Buddy Love', 'Whydunit', 'The Fool Triumphant', 'Institutionalized', 'Superhero'] }),
  f('Storyline', 'state', 'Where It Stands', { prompt: 'Introduced, Developing, Escalating, Temporarily resolved, Dormant, Reopened, Resolved, Intentionally unresolved, or your own.' }),
  f('Storyline', 'resolution', 'Resolves Now, or Held Open on Purpose'),
  f('Storyline', 'values', 'Values It Carries', { multi: true, prompt: 'Values ride the plot lines; they are not threads of their own. The first one is the value its Value Square is drawn for.' }),
  f('The Value Square', 'value_positive', 'The Positive', { prompt: 'The value whole, in your words for this storyline, such as Trust.' }),
  f('The Value Square', 'value_contrary', 'The Contrary', { prompt: 'The first step away: a negative that is not yet the opposite, such as Doubt.' }),
  f('The Value Square', 'value_contradictory', 'The Contradictory', { prompt: 'The value reversed, out in the open, such as Betrayal.' }),
  f('The Value Square', 'value_negation', 'The Negation of the Negation', { prompt: 'The opposite turned on itself, worse in kind and not only in size, such as trusting no one, not even herself, and calling it keeping watch.' }),
  f('Storyline', 'promises', 'Promises Made to the Reader', { multi: true }),
];

const MOTIF: FieldDef[] = [f('Motif', 'meaning', 'What It Means', { multi: true, prompt: 'How its meaning changes across the book.' })];

const GENERIC: FieldDef[] = [f('Notes', 'description', 'Description')];

// A clip from the Research Room keeps its attribution: what the page was, where, and when.
const RESEARCH: FieldDef[] = [
  f('The Source', 'source_title', 'Page Title'),
  f('The Source', 'source_url', 'Address', { prompt: 'Where the words came from, so you can find it again and cite it.' }),
  f('The Source', 'clipped_on', 'Clipped On'),
  f('The Source', 'trusted_source', 'From a Trusted Source', { prompt: 'The name of the source in your Trusted Sources, if it came from one.' }),
  f('The Source', 'why_it_matters', 'Why I Kept It'),
];

export const TEMPLATES: Record<string, FieldDef[]> = {
  character: CHARACTER,
  arc: ARC,
  relationship: RELATIONSHIP,
  location: PLACE,
  event: EVENT,
  clue: CLUE,
  reveal: EVENT,
  payoff: CLUE,
  line: LINE,
  beat: BEAT,
  scene_idea: SCENE_IDEA,
  scene_plan: SCENE_PLAN,
  storyworld: STORYWORLD,
  hidden_move: HIDDEN_MOVE,
  set_piece: SET_PIECE,
  storyline: STORYLINE,
  motif: MOTIF,
  question: QUESTION,
  idea: IDEA,
  song: SONG,
  interview: INTERVIEW,
  being: BEING,
  magic: MAGIC,
  culture: CULTURE,
  faction: FACTION,
  belief: BELIEF,
  language: LANGUAGE,
  source: SOURCE,
  document: DOCUMENT,
  era: ERA,
  research: RESEARCH,
};

export const KIND_LABELS: Record<string, { label: string; plural: string }> = {
  character: { label: 'Character', plural: 'Characters' },
  song: { label: 'Song', plural: 'Soundtrack' },
  being: { label: 'Kind of Being', plural: 'Kinds of Beings' },
  magic: { label: 'Magic or Power', plural: 'Magic and Powers' },
  culture: { label: 'Culture', plural: 'Cultures and Peoples' },
  faction: { label: 'Faction', plural: 'Factions and Institutions' },
  belief: { label: 'Belief', plural: 'Beliefs and Faiths' },
  language: { label: 'Language', plural: 'Languages' },
  source: { label: 'Source', plural: 'Sources and Retellings' },
  document: { label: 'In-World Document', plural: 'In-World Documents' },
  era: { label: 'Era', plural: 'World History' },
  interview: { label: 'Interview Question', plural: 'Interviews' },
  arc: { label: 'Arc', plural: 'Arcs' },
  relationship: { label: 'Relationship', plural: 'Relationships' },
  storyline: { label: 'Storyline', plural: 'Storylines' },
  location: { label: 'Place', plural: 'Places' },
  object: { label: 'Object', plural: 'Objects' },
  event: { label: 'Event', plural: 'Events' },
  clue: { label: 'Clue', plural: 'Clues' },
  reveal: { label: 'Reveal', plural: 'Reveals' },
  payoff: { label: 'Payoff', plural: 'Payoffs' },
  theme: { label: 'Theme', plural: 'Themes' },
  value: { label: 'Value', plural: 'Values' },
  motif: { label: 'Motif', plural: 'Motifs' },
  rule: { label: 'Story Rule', plural: 'Story Rules' },
  research: { label: 'Research', plural: 'Research' },
  line: { label: 'Kept Line', plural: 'Kept Lines' },
  guardrail: { label: 'Guardrail', plural: 'Guardrails' },
  question: { label: 'Question', plural: 'Questions I Have' },
  idea: { label: 'Idea', plural: "Things and Ideas I'm Thinking About" },
  thought: { label: 'Thought', plural: 'Captured Thoughts' },
  note: { label: 'Note', plural: 'Notes' },
  act: { label: 'Act', plural: 'Acts' },
  sequence: { label: 'Sequence', plural: 'Sequences' },
  beat: { label: 'Beat', plural: 'Beats' },
  scene_idea: { label: 'Scene Idea', plural: 'Scene Ideas' },
  scene_plan: { label: 'Scene Card', plural: 'Scene Cards' },
  storyworld: { label: 'Story World', plural: 'Story World' },
  hidden_move: { label: 'Hidden Move', plural: 'Secret Operations' },
  set_piece: { label: 'Set Piece', plural: 'Set Pieces' },
};

export function templateFor(kind: string): FieldDef[] { return TEMPLATES[kind] ?? GENERIC; }
