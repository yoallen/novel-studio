import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

// The teaching borrows ideas, never wording (hers, 2026-12-06). Phrases that track the source books closely
// stay out of everything the program shows; a beat or method's own name is fine, credited.
const FILES = [
  'src/core/data/brody-beats.json', 'src/core/data/save-the-cat-yolanda.json', 'src/core/structures.ts',
  ...readdirSync('src/ui/fieldteach').filter((f) => f.endsWith('.json')).map((f) => `src/ui/fieldteach/${f}`),
  ...readdirSync('src/ui/guide').filter((f) => f.endsWith('.md')).map((f) => `src/ui/guide/${f}`),
];
const CLOSE = [/one piece of information/i, /promise of the premise/i, /bouncing ball/i, /not in Kansas/i, /This is gonna be good/i, /flat tire and four cents/i,
  /clothesline/i, /henchmen/i, /wallowing beat/i, /no billboards/i, /zone of comfort/i, /pay a heavy price/i, /radically upsets/i,
  /hatred masquerading/i, /might makes right/i, /dark powers of human nature/i, /absolute and irreversible/i];

describe('borrowed ideas, our own words', () => {
  for (const f of FILES) it(f, () => {
    const t = readFileSync(f, 'utf8');
    for (const re of CLOSE) expect(t, `${f} ${re}`).not.toMatch(re);
  });
  it('Help credits every method and says the program is not affiliated', () => {
    const g = readFileSync('src/ui/guide/01-words-and-help.md', 'utf8');
    expect(g).toContain('## Credits and Trademarks');
    expect(g).toMatch(/not affiliated with, endorsed by or sponsored by/);
    for (const name of ['Blake Snyder', 'Jessica Brody', 'Christopher Vogler', 'Dan Harmon', 'Dan Wells', 'Robert McKee', 'K.M. Weiland', 'Randy Ingermanson', 'Dwight V. Swain', 'Stanley D. Williams', 'Gwen Hayes', 'Angela Ackerman']) expect(g).toContain(name);
  });
});
