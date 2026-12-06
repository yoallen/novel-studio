import { describe, it, expect } from 'vitest';
import { readingParts, firstLineOf } from '../src/core/readaloud';

const people = [{ id: 'm', names: ['Marisol'] }, { id: 'e', names: ['Eli', 'Elijah'] }];

describe('Read Aloud: who says each line', () => {
  it('gives dialogue to the character named beside it, and narration to the narrator', () => {
    const text = '“You came back,” Marisol said.\nEli shrugged. “The lamp needed me.”\n“It has needed you for eleven years.”\n“Then I am late.”\nThe wind rose.';
    const parts = readingParts(text, people);
    const said = parts.filter((p) => p.text.startsWith('“')).map((p) => p.speaker);
    expect(said).toEqual(['m', 'e', 'm', 'e']); // the last two follow the back and forth
    expect(parts.at(-1)).toMatchObject({ text: 'The wind rose.', speaker: null });
    for (const p of parts) expect(text.slice(p.start, p.start + p.text.length)).toBe(p.text);
    expect(firstLineOf(parts, 'e')).toBe('The lamp needed me.');
  });
  it('leaves a line with no one to say it to the narrator', () => {
    expect(readingParts('“Who is there?”', people)[0]!.speaker).toBeNull();
  });
});
