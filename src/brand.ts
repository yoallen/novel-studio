// Every word that speaks for the product, in one place. Change them here and the whole program follows.
// Nothing else needs to be touched: the window title, the Library's title page, the colophon on every
// page, file metadata, error messages and the Sounding Board all read from this file.

import { EDITION_ID } from './edition.js';

const STORY_CANON = {
  /** The program's name. */
  name: 'Story Canon',
  /** The line under the name on the Library's title page. Left blank, it never shows. */
  tagline: 'Where your story takes shape, and nothing gets lost.',
  /** The promise, set in italic beneath the ornament. */
  motto: 'Story Canon remembers. You decide.',
  /** The company, if and when there is one (for example "Plots and Pants"). Left blank, it never shows. */
  company: '',
};

// Mosaic & Ink: the edition with no AI in it. Its line is the one Yolanda chose on 2026-12-01.
const MOSAIC = {
  name: 'Mosaic & Ink',
  tagline: '',
  motto: '.\u00A0.\u00A0.\u00A0until the book is finished.',
  company: '',
};

export const BRAND: { readonly name: string; readonly tagline: string; readonly motto: string; readonly company: string } = EDITION_ID === 'mosaic' ? MOSAIC : STORY_CANON;
