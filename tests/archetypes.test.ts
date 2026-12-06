import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { CastLens } from '../src/core/castlens.js';
import { ARCHETYPES, ENNEAGRAM, STORY_ROLES, readEnneagram, readArchetype } from '../src/core/archetypes.js';
import { templateFor } from '../src/core/templates.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Archetypes and the Enneagram', () => {
  it('offers the three lenses on every character record, in our own words', () => {
    const fields = templateFor('character').map((f) => f.field);
    expect(fields).toEqual(expect.arrayContaining(['story_roles', 'archetype', 'enneagram']));
    expect(STORY_ROLES).toHaveLength(8); expect(ARCHETYPES).toHaveLength(12); expect(ENNEAGRAM).toHaveLength(9);
    // the Enneagram's lines: each type's stress and growth go to two other types, and every type is reached
    expect(new Set(ENNEAGRAM.map((e) => e.stress)).size).toBe(9);
    expect(new Set(ENNEAGRAM.map((e) => e.growth)).size).toBe(9);
    expect(readEnneagram('Type 6, Staying Safe')!.stress).toBe(3);
    expect(readArchetype('the rebel')!.name).toBe('The Rebel');
    expect(JSON.stringify([STORY_ROLES, ARCHETYPES, ENNEAGRAM])).not.toMatch(/—/);
  });

  it('turns two characters’ lenses into questions, and one character’s type into an arc question', () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const m = env.brain.createElement(pid, { kind: 'character', title: 'Marisol' });
    const e = env.brain.createElement(pid, { kind: 'character', title: 'Eli' });
    const say = (id: unknown, field: string, value: string) => env.brain.addStatement({ elementId: id as string, field, value, status: 'established', speaker: { kind: 'author' } });
    say(m.id, 'archetype', 'The Caregiver'); say(m.id, 'enneagram', 'Type 2, Being Needed'); say(m.id, 'story_roles', 'Hero');
    say(e.id, 'archetype', 'The Rebel'); say(e.id, 'enneagram', 'Type 6, Staying Safe'); say(e.id, 'story_roles', 'Shapeshifter');
    const r = new CastLens(env.store, env.brain).read(pid);
    expect(r.cast.find((c) => c.title === 'Eli')!.arc).toMatch(/Under pressure, Eli slides toward Type 3, Shining/);
    const pair = r.pairs[0]!;
    expect(pair.questions.join(' ')).toMatch(/Marisol \(Caregiver\) wants to protect and care for others; Eli \(Rebel\) fears powerlessness/);
    expect(pair.questions.join(' ')).toMatch(/whose side Eli is on/);
    expect(r.missingRoles).toEqual(['Mentor', 'Shadow', 'Ally']);
  });
});
