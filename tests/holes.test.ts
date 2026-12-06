import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity, HOLE_KINDS } from '../src/core/continuity.js';
import { settingsOf, mergeSettings } from '../src/core/settings.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe("The Editor's Desk: Plot Holes", () => {
  it('gathers holes into groups with plain kinds and reasons; answers clear them and Not Now sets them aside', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    st.applySaveTheCat(pid);
    const beat = (k: string) => st.beats(pid).find((b) => b.attrs.template_key === k)!.element.id as string;
    const key = env.brain.createElement(pid, { kind: 'clue', title: 'The Brass Key' });
    const tin = env.brain.createElement(pid, { kind: 'clue', title: 'The Pie Tin' });
    env.brain.addStatement({ elementId: key.id, field: 'significant', value: 'Yes', status: 'established', speaker: { kind: 'author' } });
    const plant = st.addCard(pid, { title: 'The stair', beatId: beat('setup') });
    const pay = st.addCard(pid, { title: 'Supper', beatId: beat('finale') });
    env.brain.link(pid, { fromId: plant.id, toId: key.id, relation: 'plants' as never });
    env.brain.link(pid, { fromId: pay.id, toId: tin.id, relation: 'pays_off' as never });

    const h = ct.holes(pid);
    expect(h.count).toBe(2);
    expect(h.groups.map((g) => g.name)).toEqual(['Promises Not Kept']);
    const kinds = h.groups[0]!.items.map((i) => i.kind).sort();
    expect(kinds).toEqual(['A Payoff With No Setup', 'A Setup With No Payoff']);
    const brass = h.groups[0]!.items.find((i) => i.kind === 'A Setup With No Payoff')!;
    expect(brass.why.length).toBeGreaterThan(40);
    expect(brass.links.map((l) => l.title)).toContain('The Brass Key');

    ct.respond(pid, { key: brass.key, status: 'deferred', text: brass.question });
    const after = ct.holes(pid);
    expect(after.count).toBe(1);
    expect(after.later.map((l) => l.key)).toEqual([brass.key]);
    ct.reopen(after.later[0]!.noteId!);
    expect(ct.holes(pid).count).toBe(2);
    ct.respond(pid, { key: brass.key, status: 'intentional', text: brass.question });
    expect(ct.holes(pid).count).toBe(1);
    expect(ct.holes(pid).later).toEqual([]);
  });

  it('asks about a question the story raises and never answers, and shows what the Sounding Board found', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    st.applySaveTheCat(pid);
    const beat = (k: string) => st.beats(pid).find((b) => b.attrs.template_key === k)!.element.id as string;
    const q = env.brain.createElement(pid, { kind: 'question', title: 'Who lit the lamp?' });
    const card = st.addCard(pid, { title: 'The stair', beatId: beat('setup') });
    env.brain.link(pid, { fromId: card.id, toId: q.id, relation: 'raises' as never });
    let h = ct.holes(pid);
    const open = h.groups.flatMap((g) => g.items).find((i) => i.kind === 'A Question Never Answered')!;
    expect(open.question).toBe('"The stair" raises "Who lit the lamp?", but nothing in the story answers it yet.');
    const answer = st.addCard(pid, { title: 'The lamp room', beatId: beat('finale') });
    env.brain.link(pid, { fromId: answer.id, toId: q.id, relation: 'answers' as never });
    expect(ct.holes(pid).groups.flatMap((g) => g.items).some((i) => i.kind === 'A Question Never Answered')).toBe(false);

    const p = env.brain.project(pid);
    env.brain.updateProject(pid, { profile: { ...p.profile, board_holes: { at: '2026-12-06T11:00:00.000Z', items: [{ key: 'board:1', kind: 'A Motive in Question', question: 'Why does Eli stay on the island?', why: 'Nothing keeps him there.', records: ['The stair'] }] } } });
    h = ct.holes(pid);
    const g = h.groups.find((x) => x.name === 'From the Sounding Board')!;
    expect(g.items[0]!.links.map((l) => l.title)).toEqual(['The stair']);
    expect(h.boardAt).toBe('2026-12-06T11:00:00.000Z');
    ct.respond(pid, { key: 'board:1', status: 'deferred' });
    expect(ct.holes(pid).later.map((l) => l.key)).toEqual(['board:1']);
  });

  it('every kind has a plain name and a reason, with no em dashes', () => {
    for (const k of Object.values(HOLE_KINDS)) { expect(k.kind).toMatch(/^[A-Z]/); expect(k.why).not.toMatch(/—/); expect(k.kind).not.toMatch(/—/); }
  });

  it('the Desk is closed on a new book and keeps her choices', () => {
    expect(settingsOf({}).editorsDesk).toEqual({ open: false, plotHoles: true, onHome: true, selfEdit: true, betaReaders: true });
    const next = mergeSettings({}, { editorsDesk: { open: true, plotHoles: true, onHome: false, selfEdit: false, betaReaders: true } });
    expect(settingsOf({ settings: next } as never).editorsDesk ?? next.editorsDesk).toEqual({ open: true, plotHoles: true, onHome: false, selfEdit: false, betaReaders: true });
  });
});
