import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { SelfEdit, adverbs, weakVerbs, CHECKS } from '../src/core/selfedit.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('The Editor’s Desk: Self-Editing', () => {
  it('finds adverbs but not words that only end in -ly, and names the weak verb patterns', () => {
    const a = adverbs('She walked slowly. The family was early. Slowly, quietly, the lonely boat drifted.', new Set());
    expect(a.map((g) => [g.label, g.count])).toEqual([['slowly', 2], ['quietly', 1]]);
    const w = weakVerbs('She was walking. There was a boat. He began to cry. It seemed to rain. She got the key. They were going home.');
    expect(w.map((g) => g.key)).toEqual(['was-ing', 'there-was', 'began-to', 'got', 'seemed']);
    expect(w[0]!.count).toBe(1); // "were going" is left alone: it is how plans are said
  });

  it('counts the whole book or one chapter, scene by scene, with the exact place to show', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const one = env.ms.addChapter(pid, 'Fog Week');
    const two = env.ms.addChapter(pid, 'The Storm');
    const s1 = env.ms.addScene(one.id as string, { title: 'The Stair', text: 'She really climbed slowly. She really did. Then she just stood there, really still.' });
    env.ms.addScene(two.id as string, { title: 'Supper', text: 'He was cooking quietly.' });
    const all = new SelfEdit(env.store, env.ms).pass(pid);
    const by = (k: string) => all.checks.find((c) => c.key === k)!;
    expect(by('adverbs').count).toBe(2); // slowly and quietly; really is one of her watch words
    expect(by('watch').top[0]).toMatchObject({ label: 'really', count: 3 });
    const stair = by('watch').scenes.find((s) => s.id === s1.id)!;
    expect(stair.chapter).toBe(1);
    expect(stair.items[0]).toMatchObject({ label: 'really', first: 'really', nth: 0 });
    const just = new SelfEdit(env.store, env.ms).pass(pid, { chapterId: two.id as string });
    expect(just.checks.find((c) => c.key === 'watch')!.count).toBe(0);
    expect(just.checks.find((c) => c.key === 'weak')!.top[0]!.label).toBe('Was Doing');
  });

  it('teaches each check in plain words, with no em dashes', () => {
    expect(CHECKS.map((c) => c.name)).toEqual(['Adverbs', 'Your Watch Words', 'Weak Verbs', 'Repeated Words', 'Long Sentences', 'Your Style Sheet']);
    expect(JSON.stringify(CHECKS)).not.toMatch(/—/);
  });
});
