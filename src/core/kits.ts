// Genre Starter Kits: what books like hers usually need, set up in one choice. Every part is an ordinary
// Novel Setup choice she can change or undo afterward; a kit never adds or removes anything she wrote.
// Lengths are the ranges literary agents commonly ask for (Writer's Digest's guide to word counts).

export interface Kit {
  key: string;
  name: string;
  /** A few words on the button. */
  line: string;
  genre: { key: string; name: string };
  storyType: string | null;
  framework: string;
  /** Typical length, in words. */
  length: { low: number; high: number; note: string };
}

export const KITS: Kit[] = [
  { key: 'mystery', name: 'Mystery', line: 'Clues, secrets, suspects', genre: { key: 'mystery', name: 'Mystery' }, storyType: 'whydunit', framework: 'save_the_cat',
    length: { low: 80_000, high: 90_000, note: 'A cozy mystery often runs shorter.' } },
  { key: 'romance', name: 'Romance', line: 'Two people, one ending', genre: { key: 'romance', name: 'Romance' }, storyType: 'buddy_love', framework: 'save_the_cat',
    length: { low: 80_000, high: 90_000, note: 'Category romance, written for a publisher’s line, runs shorter.' } },
  { key: 'fantasy', name: 'Fantasy', line: 'A world with rules', genre: { key: 'fantasy', name: 'Fantasy' }, storyType: 'golden_fleece', framework: 'save_the_cat',
    length: { low: 100_000, high: 115_000, note: 'A first fantasy much past 120,000 words is harder to place.' } },
  { key: 'womens_fiction', name: "Women's Fiction", line: 'An inner journey', genre: { key: 'womens_fiction', name: "Women's Fiction" }, storyType: 'rites_of_passage', framework: 'save_the_cat',
    length: { low: 80_000, high: 90_000, note: 'Upmarket and book club novels sit in the same range.' } },
];

export const kitOf = (key: string | null | undefined) => KITS.find((k) => k.key === key) ?? null;
