// Versions and file names (Yolanda, 2026-12-03): each book chooses how its exported files are named, when a
// version number goes up, and where the stamp goes inside the file. Every document keeps its own number: the
// manuscript (in all its forms), the Planning Binder, Character Profiles and the Beat Sheet.
// Pure: no Node here, so the Settings page can show the same names the exporter writes.

export type Naming = 'title' | 'datetime' | 'version' | 'version_datetime' | 'date_letter';
export type VersionWhen = 'every' | 'say_so';
export type StampWhere = 'none' | 'title' | 'foot';
export type DocKey = 'manuscript' | 'planning' | 'profiles' | 'beatsheet';

export const DOC_KEYS: DocKey[] = ['manuscript', 'planning', 'profiles', 'beatsheet'];
/** The name of each document, as the Export page and Settings show it. */
export const DOC_NAMES: Record<DocKey, string> = { manuscript: 'The Manuscript', planning: 'Planning Binder', profiles: 'Character Profiles', beatsheet: 'Beat Sheet' };
/** The words each document adds to its file name and stamp. The manuscript is the book itself, so it adds none. */
const DOC_WORDS: Record<DocKey | 'other', string> = { manuscript: '', planning: 'Planning Binder', profiles: 'Character Profiles', beatsheet: 'Beat Sheet', other: 'Planning Notes' };

export const NAMINGS: Naming[] = ['title', 'datetime', 'version', 'version_datetime', 'date_letter'];
export const NAMING_NAMES: Record<Naming, string> = {
  title: 'Title Only', datetime: 'Date and Time', version: 'Version Number', version_datetime: 'Version, Date and Time', date_letter: 'Date, With a Letter When Needed',
};

export interface VersionSettings {
  naming: Naming;
  when: VersionWhen;
  stamp: StampWhere;
  /** The version each document is on: the number on the last file made. 0 means none made yet. */
  numbers: Record<DocKey, number>;
}
export const DEFAULT_VERSIONS: VersionSettings = { naming: 'version_datetime', when: 'every', stamp: 'title', numbers: { manuscript: 0, planning: 0, profiles: 0, beatsheet: 0 } };

export function readVersions(v: unknown): VersionSettings {
  const x = (v && typeof v === 'object' ? v : {}) as Partial<VersionSettings>;
  const n = (x.numbers ?? {}) as Partial<Record<DocKey, unknown>>;
  return {
    naming: NAMINGS.includes(x.naming as Naming) ? x.naming as Naming : DEFAULT_VERSIONS.naming,
    when: x.when === 'say_so' ? 'say_so' : 'every',
    stamp: (['none', 'title', 'foot'] as const).includes(x.stamp as StampWhere) ? x.stamp as StampWhere : DEFAULT_VERSIONS.stamp,
    numbers: Object.fromEntries(DOC_KEYS.map((k) => { const v = Number(n[k]); return [k, Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 99999) : 0]; })) as Record<DocKey, number>,
  };
}

/** What the exporter remembers per document, out of sight: the last content it numbered, and today's letter. */
export interface DocState { hash: string; day: string; letter: number; letterHash: string }
export type VersionState = Partial<Record<DocKey | 'other', DocState>>;

const PLANNING = ['characters', 'beats', 'places', 'set_pieces', 'open_decisions', 'setups_payoffs'];

/** Which document an export is. A mix with the manuscript is the manuscript; a mix without it has no version number. */
export function docOf(req: { manuscript: boolean; sections: string[]; chapterIds?: string[] | null; draftId?: string | null }): { key: DocKey | null; whole: boolean } {
  if (req.manuscript) return req.draftId ? { key: null, whole: false } : { key: 'manuscript', whole: !req.chapterIds?.length };
  const s = [...new Set(req.sections)].sort();
  if (s.length === 1 && s[0] === 'characters') return { key: 'profiles', whole: true };
  if (s.length === PLANNING.length && PLANNING.every((x) => s.includes(x))) return { key: 'planning', whole: true };
  return { key: null, whole: true };
}

export interface VersionPlan {
  key: DocKey | null;
  /** The version this file carries, or null when the document has no version number. */
  n: number | null;
  /** Does this file make a new version? */
  isNew: boolean;
  letter: number;
  stem: string;
  stamp: string;
  where: StampWhere;
  number: number | null;
  state: DocState | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The stamp's way of writing a moment: December 3, 2026, 6:55 a.m. */
export function spokenTime(d: Date) {
  const h = d.getHours() % 12 || 12;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${h}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'a.m.' : 'p.m.'}`;
}
const letterOf = (n: number) => (n <= 1 ? '' : n <= 26 ? String.fromCharCode(96 + n) : `${n}`);

/**
 * The version, file name and stamp for one export.
 * Every Time I Export: a file whose content changed since the last one is a new version; the same draft in another
 * format keeps its number. Only When I Say So: a new version only when she ticks the box.
 * Part of the manuscript (some chapters) carries the version it is part of and changes nothing.
 */
export function planVersion(o: {
  vs: VersionSettings; state: VersionState; key: DocKey | null; whole: boolean; hash: string; now: Date; newVersion?: boolean;
  title: string; extra?: string;
  /** A kept draft of the manuscript: the book's own name, with no document word. */
  draft?: boolean;
}): VersionPlan {
  const { vs, key, whole, hash, now } = o;
  const prev = o.state[key ?? 'other'];
  const day = dayOf(now);
  const cur = key ? vs.numbers[key] : 0;
  let n: number | null = null, isNew = false;
  if (key) {
    if (!whole) n = Math.max(cur, 1);
    else if (vs.when === 'every') { isNew = cur === 0 || !prev || prev.hash !== hash; n = isNew ? cur + 1 : cur; }
    else { isNew = !!o.newVersion || cur === 0; n = isNew ? cur + 1 : cur; }
  }
  const letter = !whole ? (prev?.day === day ? prev.letter : 1) : prev?.day !== day ? 1 : prev.letterHash === hash ? prev.letter : prev.letter + 1;
  const word = o.draft ? '' : DOC_WORDS[key ?? 'other'];
  const time = `${day} ${pad(now.getHours())}${pad(now.getMinutes())}`;
  const v = n != null ? `v${n}` : '';
  const tail = { title: '', datetime: time, version: v || time, version_datetime: [v, time].filter(Boolean).join(' '), date_letter: [day, letterOf(letter)].filter(Boolean).join(' ') }[vs.naming];
  const stem = [o.title, word, o.extra ?? '', tail].filter(Boolean).join(' ');
  const stamp = [word, n != null ? `Version ${n}` : '', spokenTime(now)].filter(Boolean).join(', ');
  return {
    key, n, isNew, letter, stem, stamp, where: vs.stamp,
    number: key && whole ? n : null,
    state: whole ? { hash, day, letter, letterHash: hash } : null,
  };
}
