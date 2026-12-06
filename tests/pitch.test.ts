import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Setup } from '../src/core/setup.js';
import { PitchKit, PIECES } from '../src/core/pitch.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('The Pitch Kit', () => {
  it('keeps the logline as the Story World’s One Sentence, and points out what changed since each piece was written', async () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms); const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    const su = new Setup(env.store, env.brain, st, ct);
    const kit = new PitchKit(env.store, env.brain, ct, su);
    const eli = env.brain.createElement(pid, { kind: 'character', title: 'Eli' });
    kit.write(pid, 'logline', 'A lighthouse keeper who has never saved anyone must keep a stranger alive through a winter storm.');
    kit.write(pid, 'blurb', 'Marisol has climbed the dark lighthouse every night for eleven years. Then Eli washes ashore.');
    expect(su.heart(pid).sentence).toMatch(/^A lighthouse keeper/);
    let k = kit.get(pid);
    expect(k.pieces.map((p) => p.words)).toEqual([17, 0, 15]);
    expect(k.pieces[2]!.changes!.count).toBe(0);

    await wait(15);
    env.brain.addStatement({ elementId: eli.id, field: 'wound', value: 'He lost his brother.', status: 'established', speaker: { kind: 'author' } });
    env.brain.createElement(pid, { kind: 'storyline', title: 'The Harbor Fire' });
    env.brain.deleteElement(eli.id as string);
    k = kit.get(pid);
    const ch = k.pieces[2]!.changes!;
    expect(ch.added.map((a) => a.title)).toEqual(['The Harbor Fire']);
    expect(ch.gone).toEqual(['Eli']);
    expect(k.pieces[1]!.changes).toBeNull(); // nothing written, nothing to keep in step

    await wait(5);
    k = kit.checked(pid, 'blurb');
    expect(k.pieces[2]!.changes!.count).toBe(0);
  });

  it('teaches each piece with no em dashes', () => {
    expect(PIECES.map((p) => p.name)).toEqual(['The Logline', 'The Synopsis', 'The Blurb']);
    expect(JSON.stringify(PIECES)).not.toMatch(/—/);
  });
});
