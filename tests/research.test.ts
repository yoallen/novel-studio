import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Research } from '../src/core/research.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('the Research Room', () => {
  it('searches with her engine, keeps one vault of trusted sources that each book pins, and clips with attribution', () => {
    env = freshStore();
    const keeper = env.brain.createProject('The Keeper of Gull Point').id as string;
    const harbor = env.brain.createProject('The Harbor Master').id as string;
    const r = new Research(env.store, env.brain);
    expect(() => r.searchUrl('lighthouse keepers')).toThrow(/Choose your search engine/);
    r.setPrefs({ engine: 'duckduckgo' });
    expect(r.searchUrl('lighthouse keepers 1950s')).toBe('https://duckduckgo.com/?q=lighthouse%20keepers%201950s');
    r.setPrefs({ allowed: ['www.Example.org', 'example.org'] });
    expect(r.prefs().allowed).toEqual(['example.org']);
    const s = r.addSource({ name: 'Coast Guard History', url: 'https://www.history.uscg.mil/lights', why: 'Primary records of keepers' }, keeper);
    expect(s.pinned).toHaveLength(1);
    expect(r.sources(harbor)).toMatchObject({ all: [{ name: 'Coast Guard History' }], pinned: [] });
    r.pin(harbor, s.all[0]!.id, true);
    expect(r.sources(harbor).pinned).toHaveLength(1);
    const marisol = env.brain.createElement(keeper, { kind: 'character', title: 'Marisol Vega' });
    const c = r.clip(keeper, { text: 'Keepers logged every vessel that passed the light, with the hour and the weather.', title: 'Keepers and Their Logs', url: 'https://www.history.uscg.mil/lights/logs', tieTo: marisol.id as string });
    const field = (f: string) => env.brain.field(c.id, f).current?.value;
    expect(field('source_url')).toBe('https://www.history.uscg.mil/lights/logs');
    expect(field('source_title')).toBe('Keepers and Their Logs');
    expect(field('trusted_source')).toBe('Coast Guard History');
    expect(String(field('clipped_on'))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(env.brain.links(keeper).some((l) => l.from_id === c.id && l.to_id === marisol.id)).toBe(true);
    expect(() => r.clip(keeper, { text: ' ', title: '', url: 'https://x.org' })).toThrow();
  });
});
