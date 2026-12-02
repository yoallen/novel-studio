// New on your pages: names on the page that are in no record, found without any AI.
import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Found } from '../src/core/found.js';
import { WritingDesk } from '../src/core/writing.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

const PAGE = 'Sabrina Sawyer died on a Tuesday, which was rude, because Tuesday was her day off. Marcus found her first. Marcus always found things first; it was the only talent his mother ever praised. He stood in the kitchen doorway and said her name twice. Uncle Ray would want to know. Marcus did not want to be the one who told him. The Kitchen was cold. When Marcus left, Ray stayed.';

function setup() {
  env = freshStore();
  const p = env.brain.createProject('The Death of Sabrina Sawyer');
  const ch = env.ms.addChapter(p.id as string);
  const s = env.ms.addScene(ch.id as string, { title: 'The diner', text: PAGE });
  const found = new Found(env.store, env.brain, new WritingDesk(env.store, env.brain, env.ms));
  return { pid: p.id as string, sid: s.id as string, found };
}

describe('New on your pages', () => {
  it('offers names that match no record, and leaves out ordinary words', () => {
    const { pid, found } = setup();
    env.brain.createElement(pid, { kind: 'character', title: 'Sabrina Sawyer' });
    const names = found.names(pid);
    expect(names.map((n) => [n.name, n.count])).toEqual([['Marcus', 4], ['Uncle Ray', 2]]);
  });

  it('never offers a word again once she says it is not a name, or once it has a record', () => {
    const { pid, found } = setup();
    found.notAName(pid, 'Sabrina Sawyer');
    env.brain.createElement(pid, { kind: 'character', title: 'Marcus Bell' });
    expect(found.names(pid).map((n) => n.name)).toEqual(['Uncle Ray']);
  });

  it('says when a scene has no plan line and sits on no beat', () => {
    const { pid, sid, found } = setup();
    const r = found.report(pid, { scene: sid });
    expect(r.scene).toMatchObject({ id: sid, planned: false, onBeat: false });
  });
});

describe('New on your pages, and ordinary words', () => {
  it('passes over a word that only starts a sentence once, but keeps a name said mid-sentence once', () => {
    env = freshStore();
    const p = env.brain.createProject('Windows');
    const ch = env.ms.addChapter(p.id as string);
    env.ms.addScene(ch.id as string, { title: 'One', text: 'Window A words. The boat came in. She waved at Tobias and went home.' });
    const found = new Found(env.store, env.brain, new WritingDesk(env.store, env.brain, env.ms));
    expect(found.names(p.id as string).map((n) => n.name)).toEqual(['Tobias']);
  });
});
