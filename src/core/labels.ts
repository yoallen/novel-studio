// On-screen words for statuses and markers. Chosen by the author (decision D-21, 2026-10-16), then made one
// set of words everywhere, matching the guide: Decided, Developing, Still Open, Example, Suggestion.
// Mosaic & Ink speaks in the writer's own voice (Yolanda, 2026-12-02): Thinking about it, I'm not sure.
// Renamable in Settings; stored labels override these defaults. {author} is replaced with the
// author's first name from Settings, so the words work for any author using the program.

import { HAS_AI, EDITION_ID } from '../edition.js';
import { titleCase } from './titlecase.js';

const MOSAIC = EDITION_ID === 'mosaic';

export const DEFAULT_STATUS_LABELS = {
  established: 'Decided',
  developing: MOSAIC ? 'Thinking About It' : 'Developing',
  unanswered: MOSAIC ? "I'm Not Sure" : 'Still Open',
  illustrative: 'Example',
  proposed: 'Suggestion',
  set_aside: 'Set Aside',
} as const;

/** The marker for anything the author has kept for herself to write or decide (her Bible's "Over to me"). */
export const DEFAULT_OWNED_LABEL = MOSAIC ? "I've got it" : "{author}, it's on you now";

/** Mosaic & Ink's tag: three stages a writer's own work moves through. Story Canon keeps her own markers. */
export const TAG_STAGES = ["I've got it", 'On hold', "It's handled"] as const;
/** The stage that means done: it leaves the I've got it list. */
export const TAG_HANDLED = "It's handled";
/** Where was I?'s page of what is not yet settled. */
export const LOOSE_ENDS = MOSAIC ? 'Loose Ends' : 'Still Open';

export type StatusKey = keyof typeof DEFAULT_STATUS_LABELS;

export function statusLabel(status: StatusKey, overrides: Partial<Record<StatusKey, string>> = {}, author = ''): string {
  return fill(overrides[status] ?? DEFAULT_STATUS_LABELS[status], author);
}

export function ownedLabel(override: string | undefined, author: string): string {
  return fill(override ?? DEFAULT_OWNED_LABEL, author);
}

function fill(label: string, author: string): string {
  const name = author.trim();
  return name ? label.replace(/\{author\}/g, name) : label.replace(/\{author\},\s*/g, '').replace(/^./, (c) => c.toUpperCase());
}

/**
 * The circle a scene shows in the binder, from the status she chose: empty before the first drafting step,
 * half on the first drafting step (being written), full on every step after it (written).
 */
export type SceneCircle = 'empty' | 'half' | 'full';
export const CIRCLE_WORDS: Record<SceneCircle, string> = { empty: 'not started', half: 'being written', full: 'written' };
export function sceneCircle(ladder: { key: string; drafted?: boolean }[], status: string): SceneCircle {
  const at = ladder.findIndex((x) => x.key === status);
  const first = ladder.findIndex((x) => x.drafted);
  if (at < 0 || first < 0 || at < first) return 'empty';
  return at === first ? 'half' : 'full';
}

/** One line each: what the "Kept for you" markers mean. Markers she adds herself have no line. */
export const RESERVED_HINTS: Record<string, string> = {
  // Read when shown, so it follows the Sounding Board switch.
  'On hold': "Set aside for now. It stays on your I've got it list.",
  "It's handled": "Done. It has left your I've got it list, and this record remembers it was yours.",
  get 'Mine to write'() { return HAS_AI ? 'You write this one. The Sounding Board never drafts it.' : 'You write this one, start to finish.'; },
  'Mine to build': 'You work out how it is built: the mechanics, the setup, how the pieces fit.',
  'Mine to design': 'You design it: how it looks, the space, the shape of the gag or the trap.',
  'Mine to choreograph': 'You stage the movement: who goes where, the fight, the chase, the physical comedy.',
  'Mine to time': 'You set the timing: the pacing, when a reveal lands, the beat before the punchline.',
  'Mine to escalate': 'You decide how it builds, and how big it gets before it breaks.',
  'Mine to settle': 'You decide the open question here. Suggestions wait; nothing is settled for you.',
};

/** A tag stage as the screen shows it, in title case. The stored stage keeps its own words; a writer's own markers are shown as she wrote them. */
export const tagWord = (m: string): string => ((TAG_STAGES as readonly string[]).includes(m) ? titleCase(m) : m);
