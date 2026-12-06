import { describe, it, expect } from 'vitest';
import { lookUp, baseForms, tipOfTongue, wiktionary } from '../src/core/words.js';

describe('the Dictionary and Thesaurus', () => {
  it('finds a word from any form, with its meanings and other words grouped by meaning', () => {
    expect(baseForms('tides')).toContain('tide');
    const r = lookUp('Walked');
    expect(r.found).toBe('walk');
    expect(r.meanings.length).toBeGreaterThan(3);
    const dark = lookUp('dark');
    const adj = dark.meanings.find((m) => m.pos === 'Adjective')!;
    expect(adj.definition.length).toBeGreaterThan(5);
    expect(dark.meanings.some((m) => m.opposites.includes('light'))).toBe(true);
    expect(lookUp('zzqxv').found).toBeNull();
    expect(JSON.stringify(r)).not.toMatch(/_/);
  });
  it('Tip of My Tongue finds a word from what it means', () => {
    expect(tipOfTongue('tower light ships').map((x) => x.word)).toContain('beacon');
  });
  it('reads Wiktionary into plain words', async () => {
    const fake = (async () => new Response(JSON.stringify({ en: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'A <a href="x">tower</a> with a light', examples: ['the <b>lighthouse</b> at dusk'] }] }] }), { status: 200 })) as unknown as typeof fetch;
    const r = await wiktionary('lighthouse', fake);
    expect(r.meanings[0]).toEqual({ pos: 'Noun', definitions: [{ definition: 'A tower with a light', examples: ['the lighthouse at dusk'] }] });
  });
});
