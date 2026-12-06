// Does a scene turn? A rule anyone can check, with or without the Sounding Board: the Opening Value and the
// Ending Value are compared by their charge (+ or -) and, when no charge is given, by their words.

const CHARGE = /\s*[,;:]?\s*\(?\s*([+\-−–]|plus|minus|positive|negative)\s*\)?\s*$/i;

export function chargeOf(v: string): '+' | '-' | null {
  const m = CHARGE.exec(v.trim());
  if (!m) return null;
  const c = m[1]!.toLowerCase();
  return c === '+' || c === 'plus' || c === 'positive' ? '+' : '-';
}
const words = (v: string) => v.trim().replace(CHARGE, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** 'turns' when the charge changes; 'same' when it ends where it began; null when there is not enough to say. */
export function sceneTurn(start: string | null | undefined, end: string | null | undefined): 'turns' | 'same' | null {
  const a = (start ?? '').trim(), b = (end ?? '').trim();
  if (!a || !b) return null;
  const ca = chargeOf(a), cb = chargeOf(b);
  if (ca && cb) return ca === cb ? 'same' : 'turns';
  if (words(a) === words(b)) return 'same';
  return null;
}

/** How deep a value stands, after Robert McKee's value ladder. Chosen by the writer, never guessed. */
export const DEPTHS = ['The Positive', 'The Contrary', 'The Contradictory', 'The Negation of the Negation'] as const;
export type Depth = (typeof DEPTHS)[number];
export const isDepth = (d: unknown): d is Depth => typeof d === 'string' && (DEPTHS as readonly string[]).includes(d);

/**
 * A scene's turn, reading depth as well as charge. 'turns' when the charge changes; when it does not,
 * 'deeper' or 'climbing' when the writer's chosen depths differ, 'same' when they match, and 'unset'
 * when both values share a minus and no depth is chosen yet. Null when there is not enough to say.
 */
export function sceneTurnDeep(start: string | null | undefined, end: string | null | undefined, depthStart?: unknown, depthEnd?: unknown): 'turns' | 'deeper' | 'climbing' | 'same' | 'unset' | null {
  const base = sceneTurn(start, end);
  if (base !== 'same') return base;
  const ds = isDepth(depthStart) ? DEPTHS.indexOf(depthStart) : -1, de = isDepth(depthEnd) ? DEPTHS.indexOf(depthEnd) : -1;
  if (ds >= 0 && de >= 0) return de > ds ? 'deeper' : de < ds ? 'climbing' : 'same';
  const minus = chargeOf((start ?? '').trim()) === '-' && chargeOf((end ?? '').trim()) === '-';
  return minus ? 'unset' : 'same';
}

/** The signature a "keep" is tied to: change a value or a depth, and the note comes back. */
export const turnSignature = (start: string, end: string, ds?: unknown, de?: unknown) => [start.trim(), end.trim(), isDepth(ds) ? ds : '', isDepth(de) ? de : ''].join('|');
