// The Living Mosaic: pieces in the order she made them, ink and pencil, and what grew today.
import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { mosaicOf } from '../src/core/mosaic.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
const me = { kind: 'author' as const, name: 'Yolanda' };

describe('The Living Mosaic', () => {
  it('shows each decision as a piece in its own jewel, in the order she made it, and names what grew today', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const marisol = env.brain.createElement(pid, { kind: 'character', title: 'Marisol' }).id as string;
    const harbor = env.brain.createElement(pid, { kind: 'location', title: 'The Harbor' }).id as string;
    const tide = env.brain.createElement(pid, { kind: 'theme', title: 'What the Tide Keeps' }).id as string;
    env.brain.addStatement({ elementId: marisol, field: 'want', value: 'The truth about the boat', status: 'established', speaker: me, madeAt: '2026-11-01T10:00:00Z' });
    env.brain.addStatement({ elementId: harbor, field: 'description', value: 'Gray water', status: 'established', speaker: me, madeAt: '2026-12-05T15:00:00Z' });
    env.brain.addStatement({ elementId: tide, field: 'meaning', value: 'Secrets come back', status: 'developing', speaker: me, madeAt: '2026-12-05T16:00:00Z' });
    const ch = env.ms.addChapter(pid);
    env.ms.addScene(ch.id as string, { title: 'The Empty Boat', text: 'Rain on the lamp room.' });
    const m = mosaicOf(env.store, env.ms, pid, { tz: 'UTC', now: new Date('2026-12-05T18:00:00Z') });
    expect(m.pieces.map((p) => p.kind).slice(0, 3)).toEqual(['character', 'place', 'idea']);
    expect(m.pieces.some((p) => p.kind === 'scene' && p.title === 'The Empty Boat')).toBe(true);
    expect(m.pieces[0]!.title).toBe('Marisol');
    expect(m.ink).toBe(m.pieces.length - 1);
    expect(m.pencil).toBe(1);
    expect(m.grewToday?.sentence).toMatch(/^You added /);
    expect(m.grewToday?.sentence).toContain('1 piece about a place');
    expect(m.grewToday?.sentence).toContain('1 idea');
  });

  it('has nothing to say about today on a day she made nothing new', () => {
    env = freshStore();
    const pid = env.brain.createProject('Quiet').id as string;
    expect(mosaicOf(env.store, env.ms, pid, { tz: 'UTC' }).grewToday).toBeNull();
  });
});
