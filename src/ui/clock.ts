// Clock times as Yolanda writes them (2026-12-03): always with a.m. or p.m., never a bare 8:00 or "PM".
export function clockTime(d: Date, seconds = false) {
  const h = d.getHours() % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${h}:${pad(d.getMinutes())}${seconds ? `:${pad(d.getSeconds())}` : ''} ${d.getHours() < 12 ? 'a.m.' : 'p.m.'}`;
}

/** A date and a time: Oct 14, 2026, 1:34 p.m. */
export function dateAndTime(d: Date) {
  return `${d.toLocaleDateString(undefined, { dateStyle: 'medium' })}, ${clockTime(d)}`;
}
