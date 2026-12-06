import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { kindOf, KIND_WORDS } from '../src/kinds.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('project kinds', () => {
  it('a publication is made of issues and pieces; a nonfiction book of chapters and sections; a novel stays as it was', () => {
    env = freshStore();
    const paper = env.brain.createProject('Pix & Patter', { kind: 'publication' }).id as string;
    const book = env.brain.createProject('Keeping the Light', { kind: 'nonfiction' }).id as string;
    const novel = env.brain.createProject('The Keeper of Gull Point').id as string;
    const i1 = env.ms.addChapter(paper) as any;
    expect(i1.title).toBe('Issue 1');
    expect((env.ms.addScene(i1.id) as any).title).toBe('Piece 1');
    expect((env.ms.addChapter(paper) as any).title).toBe('Issue 2');
    const c1 = env.ms.addChapter(book) as any;
    expect([c1.title, (env.ms.addScene(c1.id) as any).title]).toEqual(['Chapter 1', 'Section 1']);
    const n1 = env.ms.addChapter(novel) as any;
    expect([n1.title, (env.ms.addScene(n1.id) as any).title]).toEqual(['Chapter 1', 'Scene 1']);
    expect(kindOf({})).toBe('novel');
    expect(kindOf({ kind: 'nonsense' })).toBe('novel');
    expect(KIND_WORDS.publication.Chapters).toBe('Issues');
  });
});
