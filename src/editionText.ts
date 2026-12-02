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
  ['| Developing | **Developing** |', '| \u0000DEV, Thinking about it | **Thinking about it** |'],
  ['| Still open, Open | **Still open** |', "| \u0000SO, Open, I'm not sure | **I'm not sure** |"],
  // Where was I?'s page of what is not settled yet is Loose ends.
  [/\b2 Still open\b/g, '2 Loose ends'],
  ['Page 2, Still open', 'Page 2, Loose ends'],
  ['Page 2: Still open', 'Page 2: Loose ends'],
  ['(**Today**, **Still open**', '(**Today**, **Loose ends**'],
  ['page called **Still open**', 'page called **Loose ends**'],
  ['notes you left for later), **Still open** (', 'notes you left for later), **Loose ends** ('],
  // Sentences the new words would leave awkward.
  ['Developing facts might become canon. Still open questions are not canon yet', "Facts marked Thinking about it might become canon. Questions marked I'm not sure are not canon yet"],
  ['Developing facts never replace each other', 'Facts marked Thinking about it never replace each other'],
  ['Accept as Developing when you like an idea', "Choose I'll think about it when you like an idea"],
  ['A Developing entry', 'An entry marked Thinking about it'],
  ['*(developing)*', '*(thinking about it)*'],
  ['Accept as Developing', "I'll think about it"],
  ['Shown instead of "Developing"', 'Shown instead of "Thinking about it"'],
  ['Shown instead of "Still open"', 'Shown instead of "I\'m not sure"'],
  ['The words shown everywhere for how settled something is.', 'The words shown everywhere for how settled an idea is.'],
  ['Still open on The plan page. You can write anyway.', 'Some of The plan page is not filled in yet. You can write anyway.'],
  ['(#developing-on-a-record)', '(#thinking-about-it-on-a-record)'],
  ['(#still-open-on-a-record)', '(#im-not-sure-on-a-record)'],
  ['(#is-a-scenes-status-the-same-as-decided-or-developing)', '(#is-a-scenes-status-the-same-as-decided-or-thinking-about-it)'],
  // The tag.
  ['| **Scene status steps**, **New on your pages** and **Words for decisions** |', "| **Scene status steps**, **New on your pages**, **I've got it** and **Words for decisions** |"],
  ['on page 2, Still open, until', 'on page 2, Loose ends, until'],
  ['Many set pieces are worth marking **Mine to choreograph** in Kept for you.', "Many set pieces are worth tagging **I've got it**."],
  ['[Kept for you: work only you will do](#kept-for-you-work-only-you-will-do)', "[I've got it: work you will handle yourself](#ive-got-it-work-you-will-handle-yourself)"],
  ['marked as **kept for you** (a mark for work only you will do; see ', "tagged **I've got it** (see "],
  ['you marked as kept for you, so it never drafts them', "you tagged I've got it, so it never drafts them"],
  ['| **Kept for you (N)** | Every record (and every scene) you marked Kept for you, with its marker. |', "| **I've got it (N)** | Every record (and every scene) you tagged, with its stage, until it is handled. |"],
  ['### Chips beside Kept for you', '### Chips beside the tag'],
  ['(#chips-beside-kept-for-you)', '(#chips-beside-the-tag)'],
  ['**Kept for you to write or decide**', '**Tag**'],
  ['its Kept for you mark, if it has one', 'its tag, if it has one'],
  ['your **Kept for you** mark, if you set one', 'your tag, if you set one'],
  ['beside **Kept for you**', 'beside **Tag**'],
  ['the same name, Kept for you, Legend', 'the same name, Tag, Legend'],
  [/\*\*Kept for you\*\*/g, '**Tag**'],
  // Then the words themselves.
  [/\bA Still open\b/g, "An I'm not sure"],
  [/\ba Still open\b/g, "an I'm not sure"],
  [/(?<!such )\bas \*\*Developing\*\*/g, 'marked **Thinking about it**'],
  [/(?<!such )\bas Developing\b/g, 'marked Thinking about it'],
  [/\bDeveloping\b/g, 'Thinking about it'],
  [/\bStill open\b/g, "I'm not sure"],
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
