import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('the Value Square and the braid', () => {
  it('places a storyline’s cards at the corner their Ending Value reaches, only by the depth she chose', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    st.applySaveTheCat(pid);
    const beat = (k: string) => st.beats(pid).find((b) => b.attrs.template_key === k)!.element.id as string;
    const say = (id: string, field: string, value: unknown) => env.brain.addStatement({ elementId: id, field, value, status: 'established', speaker: { kind: 'author' } });
    const link = (a: string, b: string) => env.brain.link(pid, { fromId: a, toId: b, relation: 'advances' as never });
    const a = env.brain.createElement(pid, { kind: 'storyline', title: 'Who sent the boat' });
    const c = env.brain.createElement(pid, { kind: 'storyline', title: "Cyrus's debt" });
    say(a.id, 'letter', 'A'); say(a.id, 'values', 'Trust');
    say(a.id, 'value_positive', 'Trust'); say(a.id, 'value_contrary', 'Doubt'); say(a.id, 'value_contradictory', 'Betrayal');
    const card = (title: string, k: string, start: string, end: string, ds?: string, de?: string) => {
      const cd = st.addCard(pid, { title, beatId: beat(k) });
      say(cd.id, 'value_start', start); say(cd.id, 'value_end', end);
      if (ds || de) env.brain.updateElement(cd.id, { attrs: { depth_start: ds, depth_end: de } });
      link(cd.id, a.id);
      return cd;
    };
    card('The lamp at dusk', 'opening_image', 'Trust in Cyrus +', 'Trust in Cyrus +', 'The Positive', 'The Positive');
    const office = card('Cyrus at the harbor office', 'bad_guys_close_in', 'Trust in Cyrus +', 'Trust: doubt -', 'The Positive', 'The Contrary');
    card('The logbook', 'all_is_lost', 'Trust: doubt -', 'Trust: betrayal -', 'The Contrary', 'The Contradictory');
    const inquest = card('The harbor inquest', 'break_into_three', 'Trust in Cyrus -', 'Trust in Cyrus -');
    link(inquest.id, c.id);
    const sq = ct.valueSquare(pid, a.id);
    expect(sq.value).toBe('Trust');
    expect(sq.corners.map((x) => [x.depth, x.word, x.scenes.map((s) => s.title)])).toEqual([
      ['The Positive', 'Trust', ['The lamp at dusk']],
      ['The Contrary', 'Doubt', ['Cyrus at the harbor office']],
      ['The Contradictory', 'Betrayal', ['The logbook']],
      ['The Negation of the Negation', null, []],
    ]);
    // No depth chosen: never guessed from the minus.
    expect(sq.notPlaced.map((s) => s.title)).toEqual(['The harbor inquest']);
    expect(sq.corners[1]!.scenes[0]).toMatchObject({ planId: office.id, beat: 'Bad Guys Close In', end: 'Trust: doubt -' });
    // The braid's knot: one scene that moves two storylines.
    const sl = ct.storylines(pid);
    expect(sl.touchPoints.map((t) => t.title)).toEqual(['The harbor inquest']);
    expect(() => ct.valueSquare(pid, office.id)).toThrow();
  });
});
