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
