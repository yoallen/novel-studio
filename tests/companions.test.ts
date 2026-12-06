import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Companions } from '../src/core/companions.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('companion novels', () => {
  it('two books share each event once, and each says whether it tells it, hides it, or was not there', () => {
    env = freshStore();
    const keeper = env.brain.createProject('The Keeper of Gull Point').id as string;
    const harbor = env.brain.createProject('The Harbor Master').id as string;
    env.brain.createProject('Another Book');
    const c = new Companions(env.store, env.brain);
    expect(c.get(keeper).others.map((b) => b.title)).toEqual(['Another Book', 'The Harbor Master']);
    c.join(keeper, harbor);
    const ev = c.addEvent(keeper, { title: 'The night Eli drowned', when: 'October 2012' }).events[0]!;
    c.updateEvent(keeper, ev.id, { telling: { mode: 'tells', where: 'Chapter 9, as a memory.' } });
    const fromHarbor = c.updateEvent(harbor, ev.id, { telling: { mode: 'tells', where: 'Chapter 1. He hears the mayday and does not launch the boat.' } });
    expect(fromHarbor.books.map((b) => b.title).sort()).toEqual(['The Harbor Master', 'The Keeper of Gull Point']);
    expect(fromHarbor.events[0]!.tellings[keeper]).toEqual({ mode: 'tells', where: 'Chapter 9, as a memory.' });
    expect(fromHarbor.events[0]!.tellings[harbor]!.where).toContain('mayday');
    c.leave(harbor);
    expect(c.get(harbor).events).toEqual([]);
    expect(c.get(keeper).events).toHaveLength(1);
    expect(() => c.join(keeper, keeper)).toThrow();
  });
});

describe('Plot Holes across companion novels', () => {
  it('asks when two tellings of one event disagree on when it happened or who was there', async () => {
    env = freshStore();
    const { companionQuestions } = await import('../src/core/companions.js');
    const keeper = env.brain.createProject('The Keeper of Gull Point').id as string;
    const harbor = env.brain.createProject('The Harbor Master').id as string;
    const c = new Companions(env.store, env.brain);
    c.join(keeper, harbor);
    const ev = c.addEvent(keeper, { title: 'The night Eli drowned' }).events[0]!;
    c.updateEvent(keeper, ev.id, { telling: { mode: 'tells', where: 'Chapter 9', toldWhen: '11:40 p.m.', who: 'Eli' } });
    c.updateEvent(harbor, ev.id, { telling: { mode: 'tells', where: 'Chapter 1', toldWhen: '11:40 p.m.', who: 'Eli' } });
    expect(companionQuestions(env.store, env.brain, keeper)).toEqual([]);
    c.updateEvent(harbor, ev.id, { telling: { mode: 'tells', where: 'Chapter 1', toldWhen: 'just before midnight', who: 'Eli, Cyrus' } });
    const qs = companionQuestions(env.store, env.brain, keeper);
    expect(qs.map((q) => q.kind)).toEqual(['The Two Books Disagree on When', 'Who Was There?']);
    expect(qs[1]!.question).toContain('The Harbor Master has Cyrus there and this book does not');
    // A book that was not there is never compared.
    c.updateEvent(harbor, ev.id, { telling: { mode: 'absent', where: '' } });
    expect(companionQuestions(env.store, env.brain, keeper)).toEqual([]);
    // Keeps what was recorded when only the mode changes.
    expect(c.get(keeper).events[0]!.tellings[keeper]).toMatchObject({ toldWhen: '11:40 p.m.', who: 'Eli' });
  });
});
