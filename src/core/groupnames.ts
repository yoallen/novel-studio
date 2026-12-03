// Some groups of fields are named after the teacher they come from. On screen they get a plain name
// first, with the teacher in small type, so a writer who has never met the method still knows what it is for.
// The stored group name never changes; only how it is shown.

import { titleCase } from './titlecase.js';
import { BUILT_IN_GROUPS } from './templates.js';

export const GROUP_PLAIN: Record<string, { name: string; from: string }> = {
  Ingermanson: { name: 'Goal and Motive', from: 'Ingermanson' },
  'Forces of antagonism': { name: 'What Works Against Them', from: 'McKee, forces of antagonism' },
  'Weiland Arc': { name: 'Lie and Truth', from: 'Weiland' },
  'Wound and its fallout': { name: 'Wound and Its Fallout', from: 'Ackerman and Puglisi' },
  'Traits and flaws': { name: 'Traits and Flaws', from: 'Ackerman and Puglisi' },
  'Emotion on the page': { name: 'Emotion on the Page', from: 'Ackerman and Puglisi' },
  'Moral premise': { name: 'Moral Premise', from: 'Williams' },
  'Controlling idea': { name: 'Controlling Idea', from: 'McKee' },
  'Scene and sequel': { name: 'Scene and Sequel', from: 'Swain' },
  'The turn': { name: 'The Turn', from: 'McKee' },
  'On the board': { name: "Save the Cat's Questions for This Beat", from: 'Save the Cat' },
  'The core': { name: 'The Heart of the Book', from: 'Ingermanson, the Snowflake' },
};

/** A group's name as a heading: the program's own groups in title case, hers as she wrote them. */
export function groupHeading(group: string): string {
  const g = GROUP_PLAIN[group];
  if (g) return g.name;
  return BUILT_IN_GROUPS.has(group) ? titleCase(group) : group;
}

/** "Goal and Motive (Ingermanson)", for places that show a group name as plain text. */
export function groupTitle(group: string): string {
  const g = GROUP_PLAIN[group];
  return g ? `${g.name} (${g.from})` : groupHeading(group);
}
