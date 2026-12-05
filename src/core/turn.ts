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
