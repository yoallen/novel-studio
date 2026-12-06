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
