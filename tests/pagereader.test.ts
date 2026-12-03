// The Sounding Board's part of New On Your Pages. The book here is invented for the test.
import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Conversations } from '../src/core/conversations.js';
import { Collaborator, AiClient, AiResponse } from '../src/core/ai.js';
import { Found } from '../src/core/found.js';
import { WritingDesk } from '../src/core/writing.js';
import { PageReader } from '../src/core/pagereader.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
type Req = Parameters<AiClient['create']>[0];

const CH1 = 'I turned forty the week the lamp went dark. Abel Marsh was behind the counter of the bait shop, counting hooks like they owed him money. "Morning, Birdie," he said, the way he has said it since I was six. He thinks I keep the light for the tourists. Up at Gull Point the fog came in low.';
const CH2 = 'The ferry did not run on Sundays. Somebody had left the shed door open again, and the gulls had found the bread.';

function setup(reply: (req: Req) => Record<string, unknown>) {
  env = freshStore();
  const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
  const st = new Structure(env.store, env.brain, env.ms);
  const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
  const calls: Req[] = [];
  const client: AiClient = { async create(req) { calls.push(req); const r: AiResponse = { content: [{ type: 'tool_use', id: 't', name: 'report_pages', input: reply(req) }], stop_reason: 'tool_use' }; return r; } };
  const ai = new Collaborator(env.store, env.brain, env.ms, new Conversations(env.store, env.brain), ct, () => client);
  const found = new Found(env.store, env.brain, new WritingDesk(env.store, env.brain, env.ms));
  const reader = new PageReader(env.store, env.brain, ai, found, ct);
  const wren = env.brain.createElement(pid, { kind: 'character', title: 'Wren' }).id as string;
  const abel = env.brain.createElement(pid, { kind: 'character', title: 'Abel Marsh' }).id as string;
  env.brain.addStatement({ elementId: abel, field: 'occupation', value: 'Runs the ferry', status: 'established', speaker: { kind: 'author' } });
  env.brain.addStatement({ elementId: wren, field: 'occupation', value: 'Keeps the lighthouse', status: 'established', speaker: { kind: 'author' } });
  const c1 = env.ms.addChapter(pid); const c2 = env.ms.addChapter(pid);
  const s1 = env.ms.addScene(c1.id as string, { title: 'The counter', text: CH1 }).id as string;
  const s2 = env.ms.addScene(c2.id as string, { title: 'Sunday', text: CH2 }).id as string;
  ct.setChapterPov(c1.id as string, { povElementId: wren, pov: { person: 'first' } });
  return { pid, ai, reader, calls, wren, abel, s1, s2, c1: c1.id as string, c2: c2.id as string };
}

describe('the Sounding Board reading new pages', () => {
  it('reads nothing until she turns it on, shares her pages and adds a key', async () => {
    const { pid, ai, reader, calls } = setup(() => ({ offers: [] }));
    expect((await reader.read(pid, {})).why).toBe('off');
    ai.configure(pid, { enabled: true });
    ai.configure(pid, { shareManuscript: false });
    expect((await reader.read(pid, {})).why).toBe('pages-not-shared');
    expect(calls).toHaveLength(0);
  });

  it('keeps only what is really on her pages, measured against her real records', async () => {
    const s = setup(() => {
      return {
        narrators: [{ chapter_id: s.c2, candidate_ids: [s.wren, s.abel], quote: 'Somebody had left the shed door open again' }],
        offers: [
          { group: 'new_place', scene_id: s.s1, quote: 'Up at Gull Point the fog came in low', title: 'Gull Point', description: 'Where the fog comes in.' },
          { group: 'new_character', scene_id: s.s1, quote: 'Abel Marsh was behind the counter', title: 'Abel Marsh' },
          { group: 'new_character', scene_id: s.s1, quote: 'Captain Ahab waved from the dock', title: 'Captain Ahab' },
          { group: 'other_name', scene_id: s.s1, quote: '"Morning, Birdie," he said', element_id: s.wren, name: 'Birdie', who_id: s.abel, how: 'Since she was six' },
          { group: 'belief', scene_id: s.s1, quote: 'He thinks I keep the light for the tourists', element_id: s.abel, value: 'About Wren: she keeps the light for the tourists' },
          { group: 'another_way', scene_id: s.s1, quote: 'Abel Marsh was behind the counter of the bait shop', element_id: s.abel, field: 'occupation', value: 'Runs the bait shop' },
          { group: 'answered', scene_id: s.s1, quote: 'I turned forty the week the lamp went dark', element_id: s.wren, field: 'age', value: '40' },
          { group: 'answered', scene_id: s.s1, quote: 'I turned forty', element_id: s.wren, field: 'occupation', value: 'Something else' },
        ],
        mentioned_in_passing: ['Gull Point', 'Tuesday Specials', 'Sundays'],
      };
    });
    s.ai.setKey('k'); s.ai.configure(s.pid, { enabled: true, shareManuscript: true });
    const r = await s.reader.read(s.pid, {});
    expect(r.state).toBe('read');
    const sent = String(s.calls[0]!.messages[0]!.content);
    expect(sent).toContain('viewpoint Wren');
    expect(sent).toContain('viewpoint not set');
    const groups = r.offers.map((p) => p.target.group).sort();
    // Captain Ahab is not on her pages, Abel Marsh already has a record, and occupation already had a plan, so "answered" there is dropped.
    expect(groups).toEqual(['another_way', 'answered', 'belief', 'new_place', 'other_name']);
    const another = r.offers.find((p) => p.target.group === 'another_way')!;
    expect(another.before).toEqual({ value: 'Runs the ferry' });
    expect(r.narrators).toEqual([expect.objectContaining({ chapterId: s.c2, candidates: [{ id: s.wren, title: 'Wren' }, { id: s.abel, title: 'Abel Marsh' }] })]);
    expect(r.passing).toEqual(['Sundays']);

    // Birdie goes onto Wren's Also Called, with Abel as the one who uses it.
    const birdie = r.offers.find((p) => p.target.group === 'other_name')!;
    env.brain.acceptProposal(birdie.id as string);
    expect(env.brain.alsoCalled(s.wren)).toEqual([{ name: 'Birdie', whoId: s.abel, who: 'Abel Marsh', how: 'Since she was six' }]);

    // Keep the Plan changes nothing; I'm Not Sure Yet would have made a question.
    env.brain.answerPlanDifference(another.id as string, 'keep');
    expect(env.brain.field(s.abel, 'occupation').current?.value).toBe('Runs the ferry');

    // The same pages are not read twice, and nothing she answered comes back.
    expect((await s.reader.read(s.pid, {})).state).toBe('nothing-new');
    const again = await s.reader.read(s.pid, { again: true });
    expect(again.offers).toEqual([]);
    expect(s.reader.waiting(s.pid).map((p) => p.target.group).sort()).toEqual(['answered', 'belief', 'new_place']);
    expect(s.calls).toHaveLength(2);
  });

  it('turns I\'m Not Sure Yet into an open question, and Update the Plan into the plan', async () => {
    const s = setup(() => ({ offers: [{ group: 'another_way', scene_id: s.s1, quote: 'behind the counter of the bait shop', element_id: s.abel, field: 'occupation', value: 'Runs the bait shop' }] }));
    s.ai.setKey('k'); s.ai.configure(s.pid, { enabled: true, shareManuscript: true });
    const [p] = (await s.reader.read(s.pid, {})).offers;
    const r = env.brain.answerPlanDifference(p!.id as string, 'unsure');
    expect((r.result as { title: string }).title).toBe('Abel Marsh: the plan or the page?');
    expect(env.brain.field(s.abel, 'occupation').current?.value).toBe('Runs the ferry');
    env.brain.decideProposal(p!.id as string, 'pending');
    env.brain.answerPlanDifference(p!.id as string, 'update');
    expect(env.brain.field(s.abel, 'occupation').current?.value).toBe('Runs the bait shop');
  });

  it('saves her answer to "whose eyes" where the program keeps viewpoint', () => {
    const s = setup(() => ({ offers: [] }));
    s.reader.setNarrator(s.c2, { povElementId: s.abel, person: 'first' });
    const row = env.store.db.prepare('SELECT pov_element_id FROM chapters WHERE id=?').get(s.c2) as { pov_element_id: string };
    expect(row.pov_element_id).toBe(s.abel);
  });
});
