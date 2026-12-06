import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('Choices Ahead: what depends on a choice, and the evidence for each idea', () => {
  it('finds connected records, scenes that name the record, and pages that lean toward an idea', () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const eli = env.brain.createElement(pid, { kind: 'character', title: 'Eli' });
    const key = env.brain.createElement(pid, { kind: 'clue', title: 'The Brass Key' });
    env.brain.link(pid, { fromId: eli.id, toId: key.id, relation: 'knows' as never });
    env.brain.addStatement({ elementId: eli.id, field: 'wound', value: 'He drowned his brother by accident during the storm.', status: 'developing', speaker: { kind: 'author' } });
    env.brain.addStatement({ elementId: eli.id, field: 'wound', value: 'His father abandoned the lighthouse and the family.', status: 'developing', speaker: { kind: 'author' } });
    const ch = env.ms.addChapter(pid, 'Fog Week');
    env.ms.addScene(ch.id as string, { title: 'The Stair', text: 'Eli would not speak of the storm, or of his brother, or of the water that night.' });
    env.ms.addScene(ch.id as string, { title: 'Supper', text: 'Marisol set the table for two.' });

    const d = env.brain.choiceDetail(pid, eli.id as string, 'wound');
    expect(d.records.map((r) => r.title)).toEqual(['The Brass Key']);
    expect(d.records[0]!.says).toBe('Eli knows The Brass Key');
    expect(d.scenes.map((s) => s.title)).toEqual(['The Stair']);
    expect(d.scenes[0]!.chapter).toBe(1);
    expect(d.options).toHaveLength(2);
    const drowned = d.options.find((o) => o.value.startsWith('He drowned'))!;
    expect(drowned.who).toBe('You');
    expect(drowned.pages.map((p) => p.title)).toEqual(['The Stair']);
    expect(drowned.pages[0]!.words).toEqual(expect.arrayContaining(['brother', 'storm']));
    expect(d.options.find((o) => o.value.startsWith('His father'))!.pages).toEqual([]);
  });
});
