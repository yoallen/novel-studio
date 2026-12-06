import { describe, it, expect } from 'vitest';
import { styleBreaks } from '../src/core/selfedit.js';

describe('the style sheet in Self-Editing', () => {
  it('finds a form the book never uses, and a name written with other capitals', () => {
    const text = 'She climbed the Gull Point lighthouse at dusk. The gull point light was dark. The grey fog came in. Gray again. Gull Point Light, at last.';
    const sheet = [
      { word: 'Gull Point Light', rule: 'Always capitalized; never "the Gull Point lighthouse"', never: ['Gull Point lighthouse'] },
      { word: 'gray', rule: 'Not "grey" anywhere in the book', never: ['grey'] },
      { word: 'lamp room', rule: 'Two words, lowercase', never: ['lamproom'] },
    ];
    const g = styleBreaks(text, sheet);
    expect(g.map((x) => [x.label, x.hits.map((h) => h.phrase)])).toEqual([
      ['Gull Point Light', ['Gull Point lighthouse', 'gull point light']],
      ['gray', ['grey']],
    ]);
    expect(g[0]!.why).toContain('Always capitalized');
  });
});
