// Titles and labels in Chicago title case, with Yolanda's small words (2026-12-02): a, an, the, and, but, or, nor,
// of, on, in, to, for, at, by, as, up, via stay lowercase unless first or last. Sentences stay in sentence case.
// Used where a stored name (a group of fields) is shown as a heading; the stored name itself never changes.

const SMALL = new Set('a an the and but or nor of on in to for at by as up via'.split(' '));
// A particle that belongs to its verb is capitalized: "Turn It On", "Set Up", "Bring In".
const PHRASAL: Record<string, Set<string>> = {
  on: new Set('turn turning switch switching hold go going keep try carry'.split(' ')),
  in: new Set('bring bringing fill filling sign signing log logging check checking hand'.split(' ')),
  up: new Set('calls call set setting back backing sign pick picking line lines wake hold sum keep look start close lock clear'.split(' ')),
};
const PRONOUNS = new Set('it them this that everything all one him her'.split(' '));
const PROTECT = ['Return with the Elixir', 'Dude with a Problem', 'Break into Two', 'Break into Three', 'Story Brain', 'The Story Bible', 'Sounding Board', 'ChatGPT', 'Claude'];

const capWord = (w: string) => w.replace(/^([("'‘“[*_]*)(\p{Ll})/u, (_m, p: string, c: string) => p + c.toUpperCase());
const core = (w: string) => w.replace(/^[("'‘“[*_]+/u, '').replace(/[)"'’”\].,:;!?…*_]+$/u, '').toLowerCase();

export function titleCase(s: string): string {
  const words = s.split(/(\s+)/);
  const idx = words.map((_w, i) => i).filter((i) => words[i] !== '' && !/^\s+$/.test(words[i]!));
  const out = [...words];
  idx.forEach((i, n) => {
    const w = words[i]!;
    if ((/^\p{Lu}/u.test(w) && !w.includes('-')) || !/\p{L}/u.test(w)) return;
    const c = core(w);
    const prev = n > 0 ? words[idx[n - 1]!]! : '';
    const first = n === 0 || /[:?!]$/.test(prev) || /^\(/.test(w);
    const last = n === idx.length - 1 || /[):]$/.test(w);
    let small = SMALL.has(c);
    if (small && PHRASAL[c] && n > 0) {
      const p1 = core(words[idx[n - 1]!]!), p2 = n > 1 ? core(words[idx[n - 2]!]!) : '';
      if (PHRASAL[c]!.has(p1) || (PRONOUNS.has(p1) && PHRASAL[c]!.has(p2))) small = false;
    }
    if (w.includes('-') && !w.startsWith('-')) out[i] = w.split('-').map((x, k) => (k === 0 ? (small && !first && !last ? x : capWord(x)) : SMALL.has(core(x)) ? x : capWord(x))).join('-');
    else out[i] = small && !first && !last ? w : capWord(w);
  });
  let r = out.join('');
  for (const p of PROTECT) r = r.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), p);
  return r;
}
