import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { StoryTime, QUESTION_SETS } from '../src/core/storytime.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Question sets and Ask Them All', () => {
  it('offers sets for places and more, and never asks the same question twice', () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const st = new StoryTime(env.store, env.brain, env.ms);
    const place = env.brain.createElement(pid, { kind: 'location', title: 'Gull Point Light' });
    expect(st.addInterview(place.id as string, { set: 'history' }).added).toBe(5);
    expect(st.addInterview(place.id as string, { set: 'history' }).added).toBe(0);
    const clue = env.brain.createElement(pid, { kind: 'motif', title: 'Salt' });
    expect(() => st.addInterview(clue.id as string, { question: 'Why?' })).toThrow(/no question sets/);
    expect(JSON.stringify(QUESTION_SETS)).not.toMatch(/—/);
  });

  it('puts one question to several characters, with each answer kept on their own record', () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const st = new StoryTime(env.store, env.brain, env.ms);
    const nina = env.brain.createElement(pid, { kind: 'character', title: 'Nina' });
    const bria = env.brain.createElement(pid, { kind: 'character', title: 'Bria' });
    env.brain.createElement(pid, { kind: 'character', title: 'Duncan' });
    const g = st.askAll(pid, 'What do you lie about most often?', [nina.id as string, bria.id as string]);
    expect(g.answers.map((a) => a.title).sort()).toEqual(['Bria', 'Nina']);
    env.brain.addStatement({ elementId: g.answers[0]!.interviewId, field: 'answer', value: 'Money.', status: 'developing', speaker: { kind: 'author' } });
    expect(st.askAll(pid, 'What do you lie about most often?').answers.find((a) => a.interviewId === g.answers[0]!.interviewId)!.answer).toBe('Money.');
  });
});
