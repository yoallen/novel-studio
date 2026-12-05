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
