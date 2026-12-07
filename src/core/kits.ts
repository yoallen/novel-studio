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

// ---------------------------------------------------------------- nonfiction books and publications

/** A kit for a nonfiction book: its typical length and what the program brings forward for it. */
export interface NfKit { key: string; name: string; line: string; length: { low: number; high: number; note: string }; turnsOn: string[] }

/** Lengths are common ranges for each kind of book, not rules; publishers and agents vary. */
export const NF_KITS: NfKit[] = [
  { key: 'nf_memoir', name: 'Memoir', line: 'A true story from your life', length: { low: 70_000, high: 90_000, note: 'A memoir reads like a novel, so it keeps the story tools.' },
    turnsOn: ['Every story tool, for real people, real places and real time', 'Real People in The Back of the Book: who is on the page, and whether they agree', 'Ink for what the record shows, pencil for what you remember'] },
  { key: 'nf_narrative', name: 'Narrative Nonfiction', line: 'True events, told as a story', length: { low: 80_000, high: 100_000, note: 'Heavily researched books often run longer.' },
    turnsOn: ['Every story tool', 'Notes on each chapter card, printed at the back by chapter', 'The Bibliography and Permissions in The Back of the Book'] },
  { key: 'nf_howto', name: 'How-To and Self-Help', line: 'Teach the reader to do something', length: { low: 40_000, high: 60_000, note: 'Short, useful books often sell better than long ones here.' },
    turnsOn: ["Each chapter's promise and takeaway on The Chapter Card", 'Reflection questions at the end of each chapter', 'The Book Proposal in The Pitch Kit'] },
  { key: 'nf_devotional', name: 'Devotional', line: 'Scripture, reflection, practice', length: { low: 30_000, high: 60_000, note: 'A daily devotional is often 250 to 400 words a day.' },
    turnsOn: ['Reflection questions at the end of each chapter or day', 'Permissions, with how scripture quotation works for each translation', "Each day's promise and takeaway on The Chapter Card"] },
  { key: 'nf_biography', name: 'Biography and History', line: "Someone else's life, or a time", length: { low: 80_000, high: 120_000, note: 'Notes and a bibliography are expected.' },
    turnsOn: ['Every story tool, for the people and the timeline', 'Notes and the Bibliography, printed at the back', 'Index Terms, printed as an index by chapter'] },
  { key: 'nf_essays', name: 'Essay Collection', line: 'Pieces that belong together', length: { low: 50_000, high: 75_000, note: 'Each essay is its own chapter.' },
    turnsOn: ["Each essay's promise and takeaway on The Chapter Card", 'Notes for each essay, printed at the back', 'Permissions for anything quoted'] },
];
export const nfKitOf = (key: string | null | undefined) => NF_KITS.find((k) => k.key === key) ?? null;

/** A kit for a publication: how often, how it reaches readers, its departments and its usual lengths. */
export interface PubKit { key: string; name: string; line: string; frequency: string; delivery: string[]; departments: string[]; issue: { low: number; high: number }; piece: { low: number; high: number }; note: string; turnsOn: string[] }

export const PUB_KITS: PubKit[] = [
  { key: 'newsletter', name: 'Newsletter', line: 'To an inbox, on a rhythm', frequency: 'weekly', delivery: ['email'], departments: ['The Main Piece', 'Quick Notes', 'What I Am Reading', 'Sign-Off'],
    issue: { low: 600, high: 1_500 }, piece: { low: 400, high: 1_000 }, note: 'Most newsletters are read in a few minutes; many writers aim for one main piece and a few short ones.',
    turnsOn: ['Email Newsletter (.html) chosen first when you export', 'A subject line and preview text on every issue', 'Four departments to start, yours to rename'] },
  { key: 'magazine', name: 'Magazine', line: 'Features, columns, front and back', frequency: 'monthly', delivery: ['print', 'web'], departments: ['Front of Book', 'Features', 'Columns', 'Back Page'],
    issue: { low: 8_000, high: 20_000 }, piece: { low: 1_500, high: 4_000 }, note: 'Features run longest; columns often 600 to 1,200 words; front-of-book items a few hundred.',
    turnsOn: ['The front-of-book, features, columns and back-page departments', 'A theme for each issue', 'Volume and number on each issue, if you like'] },
  { key: 'newspaper', name: 'Newspaper', line: 'News first, every issue', frequency: 'weekly', delivery: ['print'], departments: ['Front Page', 'Local', 'Opinion', 'Features', 'Calendar'],
    issue: { low: 5_000, high: 15_000 }, piece: { low: 300, high: 800 }, note: 'News stories run short; features 800 to 1,500 words; an op-ed commonly 600 to 800.',
    turnsOn: ['Front Page, Local, Opinion, Features and Calendar departments', 'The Reported Article, in the inverted pyramid, as the first kind of piece', 'Volume and number on each issue, if you like'] },
  { key: 'blog', name: 'Blog or Column', line: 'One piece at a time', frequency: 'weekly', delivery: ['web'], departments: [],
    issue: { low: 800, high: 2_000 }, piece: { low: 800, high: 2_000 }, note: 'Each issue is usually one piece.',
    turnsOn: ['One piece per issue', 'Markdown (.md) chosen first when you export, for pasting into most blog editors'] },
];
export const pubKitOf = (key: string | null | undefined) => PUB_KITS.find((k) => k.key === key) ?? null;
