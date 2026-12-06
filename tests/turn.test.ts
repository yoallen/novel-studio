import { describe, it, expect } from 'vitest';
import { sceneTurn, chargeOf } from '../src/core/turn.js';

describe('Does the scene turn?', () => {
  it('reads the charge however she writes it', () => {
    expect(chargeOf('Safety +')).toBe('+');
    expect(chargeOf('Curious, −')).toBe('-');
    expect(chargeOf('Trust (minus)')).toBe('-');
    expect(chargeOf('Hope')).toBeNull();
  });
  it('turns when the charge changes, stays when it does not, and says nothing without both values', () => {
    expect(sceneTurn('Curious, +', 'Shut out, -')).toBe('turns');
    expect(sceneTurn('Safety +', 'Calm +')).toBe('same');
    expect(sceneTurn('Hope', 'hope.')).toBe('same');
    expect(sceneTurn('Hope', 'Dread')).toBeNull();
    expect(sceneTurn('Safety +', '')).toBeNull();
  });
});

import { sceneTurnDeep, turnSignature } from '../src/core/turn.js';
describe('a turn can go deeper, not only across', () => {
  it('reads depth when the sign holds', () => {
    expect(sceneTurnDeep('Trust in Cyrus +', 'Trust in Cyrus -')).toBe('turns');
    expect(sceneTurnDeep('Trust in Cyrus -', 'Trust in Cyrus -', 'The Contrary', 'The Contradictory')).toBe('deeper');
    expect(sceneTurnDeep('Trust in Cyrus -', 'Trust in Cyrus -', 'The Negation of the Negation', 'The Contrary')).toBe('climbing');
    expect(sceneTurnDeep('Trust in Cyrus -', 'Trust in Cyrus -', 'The Contrary', 'The Contrary')).toBe('same');
    expect(sceneTurnDeep('Trust in Cyrus -', 'Trust in Cyrus -')).toBe('unset');
    expect(sceneTurnDeep('Safety +', 'Hope +')).toBe('same');
    expect(sceneTurnDeep('Trust -', 'Trust -', 'nonsense', 'The Contrary')).toBe('unset');
  });
  it('ties a kept turn to its values and depths, so a change brings the note back', () => {
    expect(turnSignature('A -', 'B -', 'The Contrary', 'The Contrary')).not.toBe(turnSignature('A -', 'B -', 'The Contrary', 'The Contradictory'));
  });
});
