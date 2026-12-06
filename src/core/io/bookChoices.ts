// Book Design: the choices for how her book looks in print and as an e-book. Pure data, shared by the
// window and the typesetter. Her manuscript is never changed by any of this.

export type MuseKey = 'clio' | 'erato' | 'melpomene' | 'thalia' | 'calliope';
export type InkKey = 'iron-gall' | 'sepia' | 'indigo' | 'lamp-black';
export type TrimKey = '5x8' | '5.25x8' | '5.5x8.5' | '6x9';
export type TypeKey = 'caslon' | 'literata';
export type OpeningKey = 'classic' | 'italic' | 'numeral' | 'plain' | 'grand';
export type OrnamentKey = 'fleuron' | 'vine' | 'rule' | 'lozenge' | 'stars' | 'space';
export type RunningKey = 'author-title' | 'title-chapter' | 'none';
export type FolioKey = 'outside-foot' | 'center-foot' | 'outside-head';

export interface BookMatter {
  titlePage: boolean;
  copyright: boolean;
  /** Blank: the usual copyright page, with her name and the year. */
  copyrightText: string;
  dedication: string;
  /** Her other books, one to a line. */
  alsoBy: string;
  acknowledgments: string;
  about: string;
}

export interface BookDesign {
  muse: MuseKey;
  ink: InkKey;
  trim: TrimKey;
  type: TypeKey;
  opening: OpeningKey;
  dropCap: boolean;
  sceneBreak: OrnamentKey;
  runningHeads: RunningKey;
  folio: FolioKey;
  rectoChapters: boolean;
  matter: BookMatter;
}

type Look = Omit<BookDesign, 'matter' | 'trim'>;

/** Five looks, each named for a muse. A look sets every choice at once; she can change any of them after. */
export const MUSES: Record<MuseKey, { name: string; line: string; look: Look }> = {
  erato: { name: 'Erato', line: 'for love stories', look: { muse: 'erato', ink: 'sepia', type: 'caslon', opening: 'italic', dropCap: true, sceneBreak: 'vine', runningHeads: 'author-title', folio: 'outside-foot', rectoChapters: false } },
  melpomene: { name: 'Melpomene', line: 'for heavy, dramatic stories', look: { muse: 'melpomene', ink: 'lamp-black', type: 'caslon', opening: 'numeral', dropCap: false, sceneBreak: 'rule', runningHeads: 'title-chapter', folio: 'outside-head', rectoChapters: true } },
  thalia: { name: 'Thalia', line: 'for light, funny stories', look: { muse: 'thalia', ink: 'indigo', type: 'literata', opening: 'plain', dropCap: false, sceneBreak: 'stars', runningHeads: 'author-title', folio: 'center-foot', rectoChapters: false } },
  calliope: { name: 'Calliope', line: 'for big, sweeping stories', look: { muse: 'calliope', ink: 'indigo', type: 'caslon', opening: 'grand', dropCap: true, sceneBreak: 'lozenge', runningHeads: 'title-chapter', folio: 'outside-foot', rectoChapters: true } },
  clio: { name: 'Clio', line: 'for classic, historical stories', look: { muse: 'clio', ink: 'iron-gall', type: 'caslon', opening: 'classic', dropCap: true, sceneBreak: 'fleuron', runningHeads: 'author-title', folio: 'outside-foot', rectoChapters: false } },
};
export const MUSE_ORDER: MuseKey[] = ['erato', 'melpomene', 'thalia', 'calliope', 'clio'];

/** The ink for chapter openings, ornaments, drop caps and running heads. The words themselves stay black. */
export const INKS: Record<InkKey, { name: string; hex: string; line: string }> = {
  'iron-gall': { name: 'Iron Gall', hex: '#2f2b45', line: 'A blue-black, like old letters.' },
  sepia: { name: 'Sepia', hex: '#5b3a24', line: 'A warm brown.' },
  indigo: { name: 'Indigo', hex: '#25336b', line: 'A deep blue.' },
  'lamp-black': { name: 'Lamp Black', hex: '#1a1a1a', line: 'Plain black.' },
};
export const INK_ORDER: InkKey[] = ['iron-gall', 'sepia', 'indigo', 'lamp-black'];

/** Trim sizes in inches, width by height. */
export const TRIMS: Record<TrimKey, { name: string; line: string; w: number; h: number }> = {
  '5x8': { name: '5 x 8 inches', line: 'a slim novel', w: 5, h: 8 },
  '5.25x8': { name: '5.25 x 8 inches', line: 'a common novel size', w: 5.25, h: 8 },
  '5.5x8.5': { name: '5.5 x 8.5 inches', line: 'digest', w: 5.5, h: 8.5 },
  '6x9': { name: '6 x 9 inches', line: 'trade paperback', w: 6, h: 9 },
};
export const TRIM_ORDER: TrimKey[] = ['5x8', '5.25x8', '5.5x8.5', '6x9'];

export const TYPES: Record<TypeKey, { name: string; line: string }> = {
  caslon: { name: 'Libre Caslon and Caslon Display', line: 'The type of the American founding: warm and classic.' },
  literata: { name: 'Literata and Caslon Display', line: 'A modern book face, easy on the eye, with Caslon for the titles.' },
};

export const OPENINGS: Record<OpeningKey, { name: string; line: string }> = {
  classic: { name: 'Classic', line: 'Number, title, ornament' },
  italic: { name: 'Italic', line: 'Number and title in italic, ornament' },
  numeral: { name: 'Numeral', line: 'A large number, a rule, the title' },
  plain: { name: 'Plain', line: 'Chapter number and title' },
  grand: { name: 'Grand', line: 'The number spelled out large, title, ornament' },
};
export const OPENING_ORDER: OpeningKey[] = ['classic', 'italic', 'numeral', 'plain', 'grand'];

export const BREAKS: Record<OrnamentKey, { name: string }> = {
  fleuron: { name: 'A small ornament' },
  vine: { name: 'A curling vine' },
  rule: { name: 'A short rule' },
  lozenge: { name: 'Three diamonds' },
  stars: { name: 'Three stars' },
  space: { name: 'A blank line' },
};
export const BREAK_ORDER: OrnamentKey[] = ['fleuron', 'vine', 'rule', 'lozenge', 'stars', 'space'];

export const RUNNING: Record<RunningKey, { name: string }> = {
  'author-title': { name: 'Your name on the left, the title on the right' },
  'title-chapter': { name: 'The title on the left, the chapter on the right' },
  none: { name: 'None' },
};
export const FOLIOS: Record<FolioKey, { name: string }> = {
  'outside-foot': { name: 'At the outside foot' },
  'center-foot': { name: 'At the center foot' },
  'outside-head': { name: 'At the outside top' },
};

/** Ornaments drawn as shapes, in a box 60 wide and 14 tall, so print and screen match without a special font. */
export const ORNAMENT_PATHS: Partial<Record<OrnamentKey, string>> = {
  fleuron: 'M30 1.6 L34.2 7 L30 12.4 L25.8 7 Z M23.6 7 C18.4 2.6 10.6 2.4 2.4 7 C10.6 5.7 18.4 5.8 23.6 7 Z M36.4 7 C41.6 2.6 49.4 2.4 57.6 7 C49.4 5.7 41.6 5.8 36.4 7 Z M23.6 7 C18.4 11.4 10.6 11.6 2.4 7 C10.6 8.3 18.4 8.2 23.6 7 Z M36.4 7 C41.6 11.4 49.4 11.6 57.6 7 C49.4 8.3 41.6 8.2 36.4 7 Z',
  vine: 'M4 9.2 C9 2.2 17 2.4 21.6 7.2 C25.4 11.2 30.6 11.2 30 7 C29.6 4.6 26.4 4.8 26.6 6.8 C27 4 31.4 3.8 31.6 7.4 C31.8 12.6 24.4 12.8 20.4 8.4 C16.6 4.2 9.8 3.8 4.6 9.8 Z M56 9.2 C51 2.2 43 2.4 38.4 7.2 C35.2 10.6 33 10.4 32.6 9 C33.6 10 35.6 9.6 37.6 7.4 C42.2 2.4 50.6 2.2 55.4 9.8 Z M8.4 6.4 C9.6 3.6 12.6 3.4 13.4 4.2 C11.8 4.4 10.2 5.2 8.4 6.4 Z M51.6 6.4 C50.4 3.6 47.4 3.4 46.6 4.2 C48.2 4.4 49.8 5.2 51.6 6.4 Z',
  rule: 'M12 6.5 H48 V7.5 H12 Z',
  lozenge: 'M12 3.6 L15.4 7 L12 10.4 L8.6 7 Z M30 2.4 L34.6 7 L30 11.6 L25.4 7 Z M48 3.6 L51.4 7 L48 10.4 L44.6 7 Z',
};

export const DEFAULT_MATTER: BookMatter = { titlePage: true, copyright: true, copyrightText: '', dedication: '', alsoBy: '', acknowledgments: '', about: '' };
export const DEFAULT_BOOK_DESIGN: BookDesign = { ...MUSES.clio.look, trim: '6x9', matter: DEFAULT_MATTER };

/** Every stored value checked against the choices, so an old or hand-edited file never breaks the book. */
export function bookDesignOf(v: unknown): BookDesign {
  const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const pick = <K extends string>(x: unknown, keys: readonly K[], d: K): K => (keys.includes(x as K) ? (x as K) : d);
  const muse = pick(s.muse, MUSE_ORDER, DEFAULT_BOOK_DESIGN.muse);
  const look = MUSES[muse].look;
  const m = (s.matter && typeof s.matter === 'object' ? s.matter : {}) as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === 'string' ? x.slice(0, 4000) : '');
  return {
    muse,
    ink: pick(s.ink, INK_ORDER, look.ink),
    trim: pick(s.trim, TRIM_ORDER, DEFAULT_BOOK_DESIGN.trim),
    type: pick(s.type, ['caslon', 'literata'] as const, look.type),
    opening: pick(s.opening, OPENING_ORDER, look.opening),
    dropCap: typeof s.dropCap === 'boolean' ? s.dropCap : look.dropCap,
    sceneBreak: pick(s.sceneBreak, BREAK_ORDER, look.sceneBreak),
    runningHeads: pick(s.runningHeads, ['author-title', 'title-chapter', 'none'] as const, look.runningHeads),
    folio: pick(s.folio, ['outside-foot', 'center-foot', 'outside-head'] as const, look.folio),
    rectoChapters: typeof s.rectoChapters === 'boolean' ? s.rectoChapters : look.rectoChapters,
    matter: {
      titlePage: typeof m.titlePage === 'boolean' ? m.titlePage : true,
      copyright: typeof m.copyright === 'boolean' ? m.copyright : true,
      copyrightText: str(m.copyrightText), dedication: str(m.dedication), alsoBy: str(m.alsoBy), acknowledgments: str(m.acknowledgments), about: str(m.about),
    },
  };
}

/** The usual copyright page for a novel. */
export function defaultCopyright(author: string, year: number) {
  return `Copyright © ${year} by ${author || 'the author'}\nAll rights reserved.\n\nThis is a work of fiction. Names, characters, places and incidents are the work of the author\u2019s imagination. Any resemblance to actual persons, living or dead, events or places is coincidental.\n\nNo part of this book may be reproduced in any form without written permission from the author, except for brief quotations in a review.`;
}

const ONES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
/** Chapter numbers spelled out, as a book sets them: One, Twelve, Forty-Two, One Hundred Three. */
export function numberWord(n: number): string {
  if (n < 20) return ONES[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${numberWord(n % 100)}` : ''}`;
  return String(n);
}
