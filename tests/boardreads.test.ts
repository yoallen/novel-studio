import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { BoardReads } from '../src/core/boardreads.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

const fakeAi = (enabled: boolean, out: Record<string, unknown> | Error) => ({
  status: () => ({ enabled, keySet: true }),
  context: () => 'CONTEXT',
  callTool: async () => { if (out instanceof Error) throw out; return out; },
}) as never;

describe('The Sounding Board’s check-in reply and what-if questions', () => {
  it('reads her words when it is on, and falls back to the coach when it is off or cannot be reached', async () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const a = { feel: 'hard' as const, words: 'The storm scene fought me all night.', wrote: 300, minutes: 90, name: 'Yolanda' };
    expect((await new BoardReads(env.brain, fakeAi(true, { reply: 'Three hundred words against a storm — that counts.' })).checkin(pid, a))).toEqual({ by: 'board', reply: 'Three hundred words against a storm, that counts.' });
    expect((await new BoardReads(env.brain, fakeAi(false, { reply: 'x' })).checkin(pid, a)).by).toBe('coach');
    expect((await new BoardReads(env.brain, fakeAi(true, new Error('offline'))).checkin(pid, a)).by).toBe('coach');
    expect((await new BoardReads(env.brain, fakeAi(true, { reply: 'x' })).checkin(pid, { ...a, words: '' })).by).toBe('coach');
  });

  it('keeps only what-if questions, at most three', async () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const card = env.brain.createElement(pid, { kind: 'scene_plan', title: 'The Stair' });
    const r = await new BoardReads(env.brain, fakeAi(true, { questions: ['What if she finds the key?', 'You should cut this.', 'What if Eli lies?', 'What if the lamp lights?', 'What if the tide turns?'] })).whatIf(card.id as string);
    expect(r.questions).toEqual(['What if she finds the key?', 'What if Eli lies?', 'What if the lamp lights?']);
  });
});
