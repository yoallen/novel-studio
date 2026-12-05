import { describe, it, expect } from 'vitest';
import { checkinReply } from '../src/core/checkin.js';

describe('How did today feel?', () => {
  it('answers what she actually said, never a stock line', () => {
    const tired = checkinReply({ feel: 'hard', words: 'So tired tonight', wrote: 420, minutes: 50, scene: 'The Empty Boat', name: 'Yolanda' });
    expect(tired).toContain('420 new words on the page in "The Empty Boat", Yolanda.');
    expect(tired).toContain('Rest is part of the work');
    const voice = checkinReply({ feel: 'good', words: "Ezra's voice finally clicked", wrote: 900, minutes: 70 });
    expect(voice).toContain('sound like themselves');
    expect(checkinReply({ feel: 'steady', words: '', wrote: 0, minutes: 40 })).toContain('Thinking, planning and deciding are part of writing a book.');
    expect(checkinReply({ feel: 'stuck', words: '', wrote: 0, minutes: 2 })).toContain('Stuck usually means a choice is waiting.');
  });
  it('says nothing with an em dash', () => {
    for (const f of ['wonderful', 'good', 'steady', 'hard', 'stuck'] as const) expect(checkinReply({ feel: f, words: '', wrote: 10, minutes: 5 })).not.toMatch(/—/);
  });
});
