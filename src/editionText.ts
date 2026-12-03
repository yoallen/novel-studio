// Words that differ live side by side in the same text, marked with HTML comments, so the guide reads
// correctly in either program, with the Sounding Board on or off, and in Markdown viewers.
//
// Whether the Sounding Board is on (Story Canon always; Mosaic & Ink once the writer turns it on):
//   <!--ai-->Only while it is on.<!--/ai-->
//   <!--noai Only while it is off.-->
//   | **Conversations** | ... <!--ai-line--> |        a whole line, only while it is on
//   | **Something** | ... <!--noai-line--> |          a whole line, only while it is off
// Which program this is, whatever the switch says:
//   <!--canon-->Only Story Canon says this.<!--/canon-->
//   <!--mosaic Only Mosaic & Ink says this.-->
//   ... <!--canon-line-->  and  ... <!--mosaic-line-->
// Mosaic & Ink also says its own name wherever "Story Canon" appears.
// The text is read when the program opens; turning the switch reloads the window (src/ui/main.tsx).

import { HAS_AI, EDITION_ID } from './edition.js';
import { BRAND } from './brand.js';

/** Keeps the passages for one side of a pair of markers and drops the other's. */
function choose(text: string, yes: string, no: string, keepYes: boolean): string {
  if (keepYes) return text
    .replace(new RegExp(`^<!--\\/?${yes}-->\\n`, 'gm'), '')
    .replace(new RegExp(`^.*<!--${no}-line-->.*(\\n|$)`, 'gm'), '')
    .replace(new RegExp(` ?<!--${yes}-line-->`, 'g'), '')
    .replace(new RegExp(`<!--${no}[\\s\\S]*?-->`, 'g'), '')
    .replace(new RegExp(`<!--\\/?${yes}-->`, 'g'), '');
  return text
    .replace(new RegExp(`^.*<!--${yes}-line-->.*(\\n|$)`, 'gm'), '')
    .replace(new RegExp(` ?<!--${no}-line-->`, 'g'), '')
    .replace(new RegExp(`<!--${yes}-->[\\s\\S]*?<!--\\/${yes}-->`, 'g'), '')
    .replace(new RegExp(`<!--${no} ?([\\s\\S]*?)-->`, 'g'), '$1');
}

export function forEdition(text: string): string {
  // The program first, so a passage for one program can hold the switch's own markers.
  let t = choose(text, 'canon', 'mosaic', EDITION_ID === 'canon');
  t = choose(t, 'ai', 'noai', HAS_AI);
  if (!HAS_AI) {
    // With the Sounding Board off, Settings has no About you page, so the pages after it move up one.
    t = t.replace(/\b6 All my novels/g, '5 All my novels').replace(/\b7 Appearance/g, '6 Appearance').replace(/\b8 Other computers and backups/g, '7 Other computers and backups');
  }
  if (EDITION_ID === 'mosaic') t = mosaicWords(t);
  if (EDITION_ID !== 'canon') {
    t = t.replace(/Story Canon/g, BRAND.name)
      // A heading that named Story Canon now names this program, so links to it follow.
      .replace(/\]\(#([^)]*)\)/g, (_m, id: string) => `](#${id.replace(/story-canon/g, BRAND.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))})`);
  }
  if (EDITION_ID !== 'canon' || !HAS_AI) t = t.replace(/\n{3,}/g, '\n\n');
  return t;
}

// Mosaic & Ink's words for decisions and for the tag (Yolanda, 2026-12-02). Specific phrases first, then the
// words themselves. A storyline's "Developing" and the labels a document uses keep their own words.
const MOSAIC_PHRASES: [RegExp | string, string][] = [
  // Kept as they are: a storyline's stage, and the words a document uses (read on import).
  ['Introduced, Developing, Escalating', 'Introduced, \u0000DEV, Escalating'],
  ['| Developing | **Developing** |', '| \u0000DEV, Thinking About It | **Thinking About It** |'],
  ['| Still open, Open | **Still Open** |', "| \u0000SO, Open, I'm Not Sure | **I'm Not Sure** |"],
  // Where was I?'s page of what is not settled yet is Loose ends.
  [/\b2 Still [Oo]pen\b/g, '2 Loose Ends'],
  [/Page 2, Still [Oo]pen/g, 'Page 2, Loose Ends'],
  [/Page 2: Still [Oo]pen/g, 'Page 2: Loose Ends'],
  ['(**Today**, **Still Open**', '(**Today**, **Loose Ends**'],
  ['page called **Still Open**', 'page called **Loose Ends**'],
  ['notes you left for later), **Still Open** (', 'notes you left for later), **Loose Ends** ('],
  // Sentences the new words would leave awkward.
  ['Developing facts might become canon. Still Open questions are not canon yet', "Facts marked Thinking About It might become canon. Questions marked I'm Not Sure are not canon yet"],
  ['Developing facts never replace each other', 'Facts marked Thinking About It never replace each other'],
  ['Accept as Developing when you like an idea', "Choose I'll Think About It when you like an idea"],
  ['A Developing entry', 'An entry marked Thinking About It'],
  ['*(developing)*', '*(thinking about it)*'],
  ['Accept as Developing', "I'll Think About It"],
  ['Shown Instead of "Developing"', 'Shown Instead of "Thinking About It"'],
  ['Shown Instead of "Still Open"', 'Shown Instead of "I\'m Not Sure"'],
  ['The words shown everywhere for how settled something is.', 'The words shown everywhere for how settled an idea is.'],
  ['Still Open on The Plan page. You can write anyway.', 'Some of The Plan page is not filled in yet. You can write anyway.'],
  ['(#developing-on-a-record)', '(#thinking-about-it-on-a-record)'],
  ['(#still-open-on-a-record)', '(#im-not-sure-on-a-record)'],
  ['(#is-a-scenes-status-the-same-as-decided-or-developing)', '(#is-a-scenes-status-the-same-as-decided-or-thinking-about-it)'],
  // The tag.
  ['| **Scene Status Steps**, **New on Your Pages** and **Words for Decisions** |', "| **Scene Status Steps**, **New on Your Pages**, **I've Got It** and **Words for Decisions** |"],
  [/on page 2, Still [Oo]pen, until/g, 'on page 2, Loose Ends, until'],
  ['Many set pieces are worth marking **Mine to choreograph** in Kept for You.', "Many set pieces are worth tagging **I've Got It**."],
  ['[Kept for You: Work Only You Will Do](#kept-for-you-work-only-you-will-do)', "[I've Got It: Work You Will Handle Yourself](#ive-got-it-work-you-will-handle-yourself)"],
  ['marked as **kept for you** (a mark for work only you will do; see ', "tagged **I've Got It** (see "],
  ['you marked as kept for you, so it never drafts them', "you tagged I've Got It, so it never drafts them"],
  ['| **Kept for You (N)** | Every record (and every scene) you marked Kept for You, with its marker. |', "| **I've Got It (N)** | Every record (and every scene) you tagged, with its stage, until it is handled. |"],
  ['### Chips Beside Kept for You', '### Chips Beside the Tag'],
  ['(#chips-beside-kept-for-you)', '(#chips-beside-the-tag)'],
  ['**Kept for You to Write or Decide**', '**Tag**'],
  ['its Kept for You mark, if it has one', 'its tag, if it has one'],
  ['your **Kept for You** mark, if you set one', 'your tag, if you set one'],
  ['beside **Kept for You**', 'beside **Tag**'],
  ['the same name, Kept for You, Legend', 'the same name, Tag, Legend'],
  [/\*\*Kept for [Yy]ou\*\*/g, '**Tag**'],
  // Then the words themselves.
  [/\bA Still [Oo]pen\b/g, "An I'm Not Sure"],
  [/\ba Still [Oo]pen\b/g, "an I'm Not Sure"],
  [/(?<!such )\bas \*\*Developing\*\*/g, 'marked **Thinking About It**'],
  [/(?<!such )\bas Developing\b/g, 'marked Thinking About It'],
  [/\bDeveloping\b/g, 'Thinking About It'],
  [/\bStill [Oo]pen\b/g, "I'm Not Sure"],
  ['\u0000DEV', 'Developing'],
  ['\u0000SO', 'Still open'],
];
function mosaicWords(text: string): string {
  let t = text;
  for (const [from, to] of MOSAIC_PHRASES) t = typeof from === 'string' ? t.split(from).join(to) : t.replace(from, to);
  return t;
}

/** The same, through every string in a nested object (the field teaching). */
export function deepForEdition<T>(v: T): T {
  if (typeof v === 'string') return forEdition(v) as T;
  if (Array.isArray(v)) return v.map(deepForEdition) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepForEdition(x)])) as T;
  return v;
}
