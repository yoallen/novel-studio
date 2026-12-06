import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Pad } from '../src/core/pad.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Scratch Pad tasks and labels', () => {
  it('makes chosen words a task with a due date, gives others a label, and finds what is due', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const pad = new Pad(env.store);
    const e = pad.add(pid, 'The fog chapter is too quiet before the harbor inquest. Check whether Eli’s compass shows up again before the Finale.') as { id: string };
    const t = pad.mark(pid, { entryId: e.id, kind: 'task', text: 'Check whether Eli’s compass shows up again before the Finale.', due: '2026-12-10' }) as { id: string };
    pad.mark(pid, { entryId: e.id, kind: 'task', text: 'Decide who cut the page from the harbor ledger.' });
    pad.mark(pid, { entryId: e.id, kind: 'label', text: 'good callback to the lamp at dusk', label: 'Finale' });
    expect(pad.marks(pid).map((m) => [m.kind, m.label, m.due])).toEqual([['task', '', '2026-12-10'], ['task', '', null], ['label', 'Finale', null]]);
    expect(pad.dueBy(pid, '2026-12-09')).toEqual([]);
    expect(pad.dueBy(pid, '2026-12-10').map((m) => m.text)).toEqual(['Check whether Eli’s compass shows up again before the Finale.']);
    expect(pad.dueBy(pid, '2026-12-14')).toHaveLength(1); // overdue still shows
    pad.updateMark(t.id, { done: true });
    expect(pad.dueBy(pid, '2026-12-14')).toEqual([]);
    expect(() => pad.mark(pid, { kind: 'label', text: 'words' })).toThrow(/needs a name/);
    expect(() => pad.mark(pid, { kind: 'task', text: 'x', due: 'Thursday' })).toThrow(/due date/);
    pad.removeMark(t.id);
    expect(pad.marks(pid)).toHaveLength(2);
  });
});

describe('My Pad for Every Book', () => {
  it('keeps entries for the writer, shared by every novel, and never in any one book', () => {
    env = freshStore();
    const a = env.brain.createProject('The Keeper of Gull Point').id as string;
    env.brain.createProject('The Harbor Master').id as string;
    const pad = new Pad(env.store);
    const e = pad.libraryAdd('A second Gull Point book: Ana, ten years on?');
    pad.libraryAdd('Write before the day job, not after.');
    expect(pad.libraryList()).toHaveLength(2);
    expect(pad.list(a)).toEqual([]);
    pad.libraryWrite(e.id, 'A second Gull Point book: Ana, ten years on, keeping the light herself?');
    expect(pad.libraryList().find((x) => x.id === e.id)?.body).toMatch(/keeping the light herself/);
    pad.libraryRemove(e.id);
    expect(pad.libraryList().map((x) => x.body)).toEqual(['Write before the day job, not after.']);
    expect(() => pad.libraryWrite(e.id, 'x')).toThrow();
  });
});
