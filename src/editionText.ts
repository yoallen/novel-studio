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
  if (EDITION_ID !== 'canon') {
    t = t.replace(/Story Canon/g, BRAND.name)
      // A heading that named Story Canon now names this program, so links to it follow.
      .replace(/\]\(#([^)]*)\)/g, (_m, id: string) => `](#${id.replace(/story-canon/g, BRAND.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))})`);
  }
  if (EDITION_ID !== 'canon' || !HAS_AI) t = t.replace(/\n{3,}/g, '\n\n');
  return t;
}

/** The same, through every string in a nested object (the field teaching). */
export function deepForEdition<T>(v: T): T {
  if (typeof v === 'string') return forEdition(v) as T;
  if (Array.isArray(v)) return v.map(deepForEdition) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepForEdition(x)])) as T;
  return v;
}
