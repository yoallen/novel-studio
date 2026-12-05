// Scene Ideas: every scene card grows from one, and an idea becomes a card that remembers it.
import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { SceneIdeas } from '../src/core/ideas.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Scene Ideas', () => {
  it('keeps ideas with their purpose, and makes a card that remembers where it grew from', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const ideas = new SceneIdeas(env.store, env.brain);
    const a = ideas.add(pid, 'The empty boat comes in on the tide\nNo one will say whose it is.', 'brainstorming');
    expect(ideas.list(pid)[0]).toMatchObject({ title: 'The empty boat comes in on the tide', purpose: 'brainstorming', card: null });
    const card = ideas.toCard(a.id as string);
    expect(env.brain.field(card.id as string, 'idea').latest?.value).toContain('No one will say');
    const after = ideas.list(pid)[0]!;
    expect(after.purpose).toBe('becoming');
    expect(after.card?.id).toBe(card.id);
    expect(ideas.toCard(a.id as string).id).toBe(card.id);
  });

  it('gives a card made any other way an idea of its own words', () => {
    env = freshStore();
    const pid = env.brain.createProject('Another').id as string;
    const card = env.brain.createElement(pid, { kind: 'scene_plan', title: 'Lamp Room at Midnight' });
    const list = new SceneIdeas(env.store, env.brain).list(pid);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: 'Lamp Room at Midnight', purpose: 'becoming' });
    expect(list[0]!.card?.id).toBe(card.id);
  });
});
