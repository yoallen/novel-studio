import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('A beat on the scene card, from any method', () => {
  it('lets a card stand on a beat even when the book uses no structure, without changing her plan', () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const card = st.addCard(pid, { title: 'The stair' });
    expect(st.spine(pid)).toBeNull();
    const ch = st.beatChoices(pid);
    expect(ch.methods.map((m) => m.name)).toEqual(expect.arrayContaining(['Save the Cat', "The Hero's Journey", "Freytag's Pyramid"]));
    const hj = ch.methods.find((m) => m.template === 'heros_journey')!;
    st.placeOnBeat(card.id as string, 'heros_journey', hj.beats[1]!.key);
    expect(st.spine(pid)).toBeNull(); // no plan was forced on her
    expect(st.decidedBeat(card.id as string)).toBeTruthy();
    const again = st.beatChoices(pid).methods.find((m) => m.template === 'heros_journey')!;
    expect(again.beats[1]!.id).toBe(st.decidedBeat(card.id as string));
    expect(again.inBook).toBe(false);
    // Turning the whole method on later keeps the card where it stands.
    st.applyTemplate(pid, 'heros_journey');
    expect(st.beats(pid, 'heros_journey').filter((b) => b.attrs.template_key === hj.beats[1]!.key)).toHaveLength(1);
    st.unplace(card.id as string);
    expect(st.decidedBeat(card.id as string)).toBeNull();
  });

  it('puts her plan first when she has one', () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    st.applyTemplate(pid, 'story_circle');
    const ch = st.beatChoices(pid);
    expect(ch.methods[0]).toMatchObject({ template: 'story_circle', isSpine: true, inBook: true });
    const card = st.addCard(pid, { title: 'x' });
    st.placeOnBeat(card.id as string, 'save_the_cat', 'catalyst');
    expect(st.spine(pid)).toBe('story_circle');
  });
});
