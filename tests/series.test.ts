import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { SeriesMemory } from '../src/core/series.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Series Memory', () => {
  it('knows the books of a series, what the books before know, and the threads they left open', () => {
    env = freshStore();
    const one = env.brain.createProject('The Keeper of Gull Point').id as string;
    const two = env.brain.createProject('The Harbor Fire').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const sm = new SeriesMemory(env.store, env.brain, new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st)));
    const marisol = env.brain.createElement(one, { kind: 'character', title: 'Marisol' });
    env.brain.addStatement({ elementId: marisol.id, field: 'wound', value: 'Her brother drowned.', status: 'established', speaker: { kind: 'author' } });
    env.brain.createElement(one, { kind: 'location', title: 'Gull Point Light' });
    env.brain.createElement(one, { kind: 'question', title: 'Who lit the lamp the night Eli drowned?' });
    env.brain.createElement(two, { kind: 'location', title: 'Gull Point Light' });
    expect(sm.memory(two).series).toBeNull();
    sm.set(one, { name: 'The Gull Point Mysteries', number: 1 });
    const m = sm.set(two, { name: 'the gull point mysteries', number: 2 });
    expect(m.books.map((b) => [b.number, b.title])).toEqual([[1, 'The Keeper of Gull Point'], [2, 'The Harbor Fire']]);
    const before = m.before[0]!;
    expect(before.book.title).toBe('The Keeper of Gull Point');
    expect(before.groups.find((g) => g.kind === 'character')!.records[0]).toMatchObject({ title: 'Marisol', decided: 1, here: false });
    expect(before.groups.find((g) => g.kind === 'location')!.records[0]!.here).toBe(true);
    expect(before.threads.map((t) => t.text)).toContain('Who lit the lamp the night Eli drowned?');
    expect(sm.memory(one).before).toEqual([]); // book one has nothing before it
    expect(() => sm.set(two, { name: 'X', number: 0 })).toThrow(/whole number/);
  });
});

describe('Planted for a later book', () => {
  it('plants a clue in Book 1, shows it to Book 2, and marks it paid off there', () => {
    env = freshStore();
    const one = env.brain.createProject('The Keeper of Gull Point').id as string;
    const two = env.brain.createProject('The Harbor Fire').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const sm = new SeriesMemory(env.store, env.brain, new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st)));
    sm.set(one, { name: 'The Gull Point Mysteries', number: 1 });
    sm.set(two, { name: 'The Gull Point Mysteries', number: 2 });
    const knife = env.brain.createElement(one, { kind: 'object', title: "Eli's Knife" });
    const m1 = sm.plant(knife.id as string, { forBook: 'Book 2', note: 'The missing October 2012 page turns up.' });
    expect(m1.plantedHere.map((p) => [p.title, p.forBook])).toEqual([["Eli's Knife", 'Book 2']]);
    const m2 = sm.memory(two);
    expect(m2.before[0]!.planted).toMatchObject([{ title: "Eli's Knife", note: 'The missing October 2012 page turns up.', paidHere: false, paidIn: null }]);
    expect(() => sm.payOff(one, knife.id as string, true)).toThrow();
    expect(sm.payOff(two, knife.id as string, true).before[0]!.planted[0]!.paidHere).toBe(true);
    expect(sm.memory(one).plantedHere[0]!.paidIn).toBe('The Harbor Fire');
    expect(sm.payOff(two, knife.id as string, false).before[0]!.planted[0]!.paidHere).toBe(false);
    expect(sm.plant(knife.id as string, null).plantedHere).toEqual([]);
  });
});
