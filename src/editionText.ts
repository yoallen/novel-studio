// Words that differ between the two editions live side by side in the same text, marked with
// HTML comments, so the guide reads correctly in either program and in Markdown viewers:
//   <!--ai-->Only Story Canon says this.<!--/ai-->
//   <!--noai Only Mosaic & Ink says this.-->
// A whole line (a table row, a list item) belongs to one edition with a marker anywhere in it:
//   | **Conversations** | ... <!--ai-line--> |      only in Story Canon
//   | **Something** | ... <!--noai-line--> |        only in Mosaic & Ink
// Story Canon keeps the first and drops the second (a comment is invisible in Markdown anyway).
// Mosaic & Ink drops the first, keeps the second, and says its own name wherever "Story Canon" appears.

import { HAS_AI } from './edition.js';
import { BRAND } from './brand.js';

export function forEdition(text: string): string {
  if (HAS_AI) return text.replace(/^<!--\/?ai-->\n/gm, '').replace(/^.*<!--noai-line-->.*(\n|$)/gm, '').replace(/ ?<!--ai-line-->/g, '').replace(/<!--noai[\s\S]*?-->/g, '').replace(/<!--\/?ai-->/g, '');
  return text
    .replace(/^.*<!--ai-line-->.*(\n|$)/gm, '')
    .replace(/ ?<!--noai-line-->/g, '')
    .replace(/<!--ai-->[\s\S]*?<!--\/ai-->/g, '')
    .replace(/<!--noai ?([\s\S]*?)-->/g, '$1')
    .replace(/Story Canon/g, BRAND.name)
    // Settings has no collaborator or About you pages here, so the later pages move up two.
    .replace(/\b6 All my novels/g, '4 All my novels').replace(/\b7 Appearance/g, '5 Appearance').replace(/\b8 Other computers and backups/g, '6 Other computers and backups')
    // A heading that named Story Canon now names this edition, so links to it follow.
    .replace(/\]\(#([^)]*)\)/g, (_m, id: string) => `](#${id.replace(/story-canon/g, BRAND.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))})`)
    .replace(/\n{3,}/g, '\n\n');
}

/** The same, through every string in a nested object (the field teaching). */
export function deepForEdition<T>(v: T): T {
  if (typeof v === 'string') return forEdition(v) as T;
  if (Array.isArray(v)) return v.map(deepForEdition) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepForEdition(x)])) as T;
  return v;
}
