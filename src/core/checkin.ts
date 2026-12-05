// How Did Today Feel?: the coach's answer to what she said about the session she just finished.
// No stock line: the answer is built from her own choice, her own words and what the session held.
// No AI needed. (With the Sounding Board on, it can read her words more closely; that comes later.)

export type Feel = 'wonderful' | 'good' | 'steady' | 'hard' | 'stuck';
export const FEELS: { key: Feel; label: string }[] = [
  { key: 'wonderful', label: 'Wonderful' }, { key: 'good', label: 'Good' }, { key: 'steady', label: 'Steady' }, { key: 'hard', label: 'Hard' }, { key: 'stuck', label: 'Stuck' },
];

const n = (x: number) => x.toLocaleString('en-US');
const has = (t: string, ...w: string[]) => w.some((x) => new RegExp(`\\b${x}`, 'i').test(t));

/** Two or three sentences: what she did, an answer to how it felt, and one thing about writing that fits. */
export function checkinReply(a: { feel: Feel | null; words: string; wrote: number; minutes: number; scene?: string | null; name?: string | null }): string {
  const said = (a.words ?? '').trim();
  const out: string[] = [];
  const who = a.name ? `, ${a.name}` : '';
  // What the session held, in her terms.
  if (a.wrote > 0) out.push(`You put ${n(a.wrote)} new word${a.wrote === 1 ? '' : 's'} on the page${a.scene ? ` in "${a.scene}"` : ''}${who}.`);
  else if (a.minutes >= 10) out.push(`You gave your story ${a.minutes >= 60 ? `${Math.round(a.minutes / 60 * 10) / 10} hours` : `${a.minutes} minutes`} today${who}. Thinking, planning and deciding are part of writing a book.`);
  else out.push(`You showed up for your story today${who}.`);
  // An answer to how it felt, shaped by her own words.
  if (has(said, 'tired', 'exhaust', 'drained', 'sleep')) out.push('Tired writing still counts. Rest is part of the work, and tomorrow\'s page will be easier to start because today\'s is there.');
  else if (has(said, 'block', 'stuck', 'don.t know', 'lost')) out.push('Not knowing what comes next is a normal part of the middle. Before you start tomorrow, write one question about the scene in your Scratch Pad, and let it work on you overnight.');
  else if (has(said, 'character', 'voice', 'dialogue')) out.push('When a character starts to sound like themselves, the book starts to write itself a little. Hold on to that voice: tomorrow, open with a line of their dialogue.');
  else if (has(said, 'plot', 'twist', 'figured', 'realiz', 'discover')) out.push('A discovery like that is real progress, even when the word count is small. If it changes the plan, add it to the Story Brain while it is fresh.');
  else if (a.feel === 'wonderful' || a.feel === 'good') out.push('Notice what made today work: the time, the place, the scene you started with. That is a pattern worth repeating.');
  else if (a.feel === 'steady') out.push('Steady days are how books get finished. Most of a novel is written on days that felt ordinary.');
  else if (a.feel === 'hard') out.push('Hard days build the book too. Writers often find, on rereading, that the pages from the hard days are as good as the rest.');
  else if (a.feel === 'stuck') out.push('Stuck usually means a choice is waiting. Ask your viewpoint character what they want most in this scene, and what they would never do to get it.');
  else out.push('Every session adds a piece to your mosaic.');
  return out.join(' ');
}
