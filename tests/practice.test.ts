import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { makePractice, PRACTICE_TITLE } from '../src/core/practice.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('the Practice Book', () => {
  it('makes The Keeper of Gull Point as a real book, from the canon only', () => {
    env = freshStore();
    const st = new Structure(env.store, env.brain, env.ms);
    const { projectId } = makePractice(env.brain, env.ms, st);
    expect(env.brain.project(projectId).title).toBe(PRACTICE_TITLE);
    const names = env.brain.elements(projectId, { kind: 'character' }).map((e) => e.title).sort();
    expect(names).toEqual(['Ana Ruiz', 'Cyrus Hale', 'Eli Vega', 'Marisol Vega']);
    expect(env.brain.elements(projectId, { kind: 'storyline' }).map((e) => e.title).sort()).toEqual(['Cyrus\'s debt', 'Marisol and Ana', 'Who sent the boat']);
    const out = env.ms.outline(projectId) as any;
    const text = JSON.stringify(out);
    expect(text).toContain('The Lamp at Dusk');
    expect(text).toContain('The Harbor Office');
    // Never her own novels.
    const all = JSON.stringify(env.store.db.prepare('SELECT * FROM statements').all()) + JSON.stringify(env.store.db.prepare('SELECT * FROM scenes').all());
    for (const w of ['Kevin', 'Francine', 'Sabrina', 'I Declare War', 'Anthony']) expect(all).not.toContain(w);
    expect(all).not.toMatch(/—/);
  });
});
