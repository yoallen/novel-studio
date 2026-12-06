import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Conversations } from '../src/core/conversations.js';
import { Collaborator, AiClient, AiResponse, stripPageCitations } from '../src/core/ai.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

type Req = Parameters<AiClient['create']>[0];
function fake(script: (req: Req, call: number) => AiResponse) {
  const calls: Req[] = [];
  const client: AiClient = { async create(req) { calls.push(JSON.parse(JSON.stringify(req)) as Req); return script(req, calls.length); } };
  return { calls, factory: () => client };
}

function setup(script: (req: Req, call: number) => AiResponse) {
  env = freshStore();
  const pid = env.brain.createProject('Any Story', { settings: { authorName: 'Yolanda' } }).id as string;
  const st = new Structure(env.store, env.brain, env.ms);
  const rp = new Ripple(env.store, env.brain, env.ms, st);
  const ct = new Continuity(env.store, env.brain, env.ms, st, rp);
  const convs = new Conversations(env.store, env.brain);
  const f = fake(script);
  const ai = new Collaborator(env.store, env.brain, env.ms, convs, ct, f.factory);
  return { pid, convs, ai, calls: f.calls, st };
}

const say = (text: string): AiResponse => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn' });

describe('the collaborator (R-A-089 to R-A-108)', () => {
  it('sends nothing until she turns it on and adds a key', async () => {
    const { pid, convs, ai, calls } = setup(() => say('hi'));
    const c = convs.create(pid, { title: 'Talk' });
    await expect(ai.ask(c.id as string, { text: 'Hello' })).rejects.toThrow(/off for this novel/);
    ai.configure(pid, { enabled: true });
    await expect(ai.ask(c.id as string, { text: 'Hello' })).rejects.toThrow(/API key/);
    expect(calls).toHaveLength(0);
    expect(ai.status(pid).consentedAt).toBeTruthy();
  });

  it('knows the author only as the author describes themselves', async () => {
    const { pid, convs, ai, calls } = setup(() => say('Glad to meet you.'));
    ai.setKey('k'); ai.configure(pid, { enabled: true });
    const c = convs.create(pid, { title: 'Hello' });
    await ai.ask(c.id as string, { text: 'Hi' });
    expect(calls[0]!.system).toContain('use they when unknown');
    expect(calls[0]!.system).not.toContain('Pronouns:');
    env.store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('author_profile',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify({ about: { name: 'Sam', pronouns: 'he/they', helpStyle: 'Teach first, then show.' } }));
    await ai.ask(c.id as string, { text: 'Again' });
    const sys = calls[calls.length - 1]!.system;
    expect(sys).toContain('You are talking with Sam');
    expect(sys).toContain('Pronouns: he/they.');
    expect(sys).toContain('How they like to be helped: Teach first, then show.');
  });

  it('reads her decisions, guardrails and kept scenes first, and labels assistant-origin facts', async () => {
    const { pid, convs, ai, calls } = setup(() => say('Here is a thought.'));
    const kevin = env.brain.createElement(pid, { kind: 'character', title: 'Cyrus' });
    env.brain.addStatement({ elementId: kevin.id as string, field: 'lie', value: 'Love must be earned by being useful', status: 'established', speaker: { kind: 'author' } });
    env.brain.addStatement({ elementId: kevin.id as string, field: 'ghost', value: 'An old possibility', status: 'set_aside', speaker: { kind: 'author' } });
    env.brain.createElement(pid, { kind: 'guardrail', title: 'Cyrus is never cruel', parentId: kevin.id as string });
    const ch = env.ms.addChapter(pid);
    env.ms.addScene(ch.id as string, { title: 'The Confession' });
    const sc = env.ms.addScene(ch.id as string, { title: 'Porch talk', text: 'He sat down.' });
    env.ms.updateSceneMeta(sc.id as string, { reserved: 'Mine to write' });
    ai.setKey('sk-test'); ai.configure(pid, { enabled: true });
    const c = convs.create(pid, { title: 'Cyrus' });
    await ai.ask(c.id as string, { text: 'What is Cyrus afraid of?', mode: 'teach' });
    const first = calls[0]!;
    const ctx = String(first.messages[0]!.content);
    expect(ctx).toContain('Love must be earned by being useful');
    expect(ctx).toContain('[Decided');
    expect(ctx).not.toContain('An old possibility');
    expect(ctx).toContain('Cyrus is never cruel');
    expect(ctx).toContain('Porch talk (Mine to write)');
    expect(ctx).toContain('What is Cyrus afraid of?');
    expect(first.system).toContain('Never write or rewrite the author’s manuscript');
    expect(first.system).toContain('Teach it');
    expect(first.model).toBe('claude-opus-5-5');
  });

  it('keeps prose private unless she shares it', async () => {
    const { pid, convs, ai, calls } = setup(() => say('ok'));
    const ch = env.ms.addChapter(pid);
    const sc = env.ms.addScene(ch.id as string, { title: 'Opening', text: 'The secret first line.' });
    ai.setKey('k'); ai.configure(pid, { enabled: true });
    const c = convs.create(pid, { title: 'Scene' });
    await ai.ask(c.id as string, { text: 'Critique this', mode: 'critique', sceneId: sc.id as string });
    expect(String(calls[0]!.messages[0]!.content)).not.toContain('The secret first line.');
    expect(calls[0]!.system).toContain('Quiet');
    ai.configure(pid, { shareManuscript: true });
    await ai.ask(c.id as string, { text: 'And now?', mode: 'critique', sceneId: sc.id as string });
    expect(JSON.stringify(calls[1]!.messages)).toContain('The secret first line.');
  });

  it('suggestions wait for her; nothing becomes a decision on its own', async () => {
    let kevinId = '';
    const { pid, convs, ai } = setup((req, n) => n === 1
      ? { content: [{ type: 'text', text: 'Two ideas.' }, { type: 'tool_use', id: 't1', name: 'suggest_fact', input: { element_id: kevinId, field: 'Fear', value: 'Being left behind' } }, { type: 'tool_use', id: 't2', name: 'suggest_question', input: { question: 'Who taught Cyrus to be useful?', about_element_id: kevinId } }, { type: 'tool_use', id: 't3', name: 'suggest_fact', input: { element_id: 'nope', field: 'x', value: 'y' } }], stop_reason: 'tool_use' }
      : say(JSON.stringify(req.messages).includes('Not recorded') ? 'One could not be saved.' : 'Done.'));
    kevinId = env.brain.createElement(pid, { kind: 'character', title: 'Cyrus' }).id as string;
    ai.setKey('k'); ai.configure(pid, { enabled: true });
    const c = convs.create(pid, { title: 'Cyrus' });
    const r = await ai.ask(c.id as string, { text: 'Ideas?' });
    expect(r.reply.text).toContain('Two ideas.');
    expect(r.reply.text).toContain('One could not be saved.');
    const pending = env.brain.proposals(pid, 'pending');
    expect(pending).toHaveLength(2);
    const fact = pending.find((p) => p.kind === 'statement')!;
    expect(fact.target).toMatchObject({ elementId: kevinId, field: 'fear' });
    expect(fact.turn_id).toBe(r.reply.id);
    const fear = env.brain.elementPage(kevinId).fields.find((f) => f.view.field === 'fear');
    expect(fear?.view.current ?? null).toBeNull();
    expect(fear?.view.latest ?? null).toBeNull();
    // The question waits too: it is not one of her questions until she accepts it.
    expect(env.brain.elements(pid, { kind: 'question' })).toHaveLength(0);
    const ask = pending.find((p) => p.kind === 'element')!;
    env.brain.acceptProposal(ask.id as string);
    const q = env.brain.elements(pid, { kind: 'question' });
    expect(q).toHaveLength(1);
    expect(q[0]!.title).toBe('Who taught Cyrus to be useful?');
    expect(env.brain.elementPage(q[0]!.id as string).links.length).toBe(1);
    const full = convs.full(c.id as string);
    expect((full.turns as { speaker_kind: string }[]).map((t) => t.speaker_kind)).toEqual(['author', 'assistant']);
  });

  it('never passes on page or chapter citations, or em dashes', () => {
    expect(stripPageCitations('See Story by Robert McKee, p. 112, and The Anatomy of Story (chapter 4).')).toBe('See Story by Robert McKee, and The Anatomy of Story.');
    expect(stripPageCitations('In your chapter 3, Cyrus waits.')).toBe('In your chapter 3, Cyrus waits.');
    expect(stripPageCitations('A beat—then silence')).toBe('A beat, then silence');
  });
});

describe('when Claude cannot be reached', () => {
  it('her message is kept and the reason is plain', async () => {
    const { pid, convs, ai } = setup(() => { throw Object.assign(new Error('x'), { status: 401 }); });
    ai.setKey('bad'); ai.configure(pid, { enabled: true });
    const c = convs.create(pid, { title: 'T' });
    await expect(ai.ask(c.id as string, { text: 'Keep this' })).rejects.toThrow(/did not accept the API key/);
    expect((convs.full(c.id as string).turns as { text: string }[]).map((t) => t.text)).toEqual(['Keep this']);
  });

  it('sees her beat sheet: her words on each beat and the cards placed there', () => {
    const { pid, ai, st } = setup(() => say('ok'));
    st.applyTemplate(pid, 'save_the_cat');
    const setupBeat = st.beats(pid).find((b) => b.element.title === 'Set-up' || b.element.title === 'Setup')!;
    env.brain.addStatement({ elementId: setupBeat.element.id as string, field: 'plan', value: 'Cyrus guards his driveway like a border.', status: 'developing', speaker: { kind: 'author' } });
    const card = st.addCard(pid, { title: 'The five-dollar bill', beatId: setupBeat.element.id as string });
    void card;
    const all = ai.context(pid);
    expect(all).toMatch(/BEAT SHEET/);
    expect(all).toContain('Cyrus guards his driveway like a border.');
    expect(all).toMatch(/scenes placed here: The five-dollar bill/);
    const focus = ai.context(pid, setupBeat.element.id as string);
    expect(focus).toMatch(/FOCUS: beat/);
    expect(focus).toMatch(/What this beat is/);
  });
});

import { mayLines, DEFAULT_MAY } from '../src/core/ai.js';
describe('the Sounding Board, permission by permission', () => {
  it('turns each permission she switches off into a standing rule', () => {
    expect(mayLines(DEFAULT_MAY)).toEqual([]);
    const lines = mayLines({ ...DEFAULT_MAY, brainstorm: false, examples: false });
    expect(lines.join('\n')).toMatch(/turned off brainstorming/);
    expect(lines.join('\n')).toMatch(/never write example passages/);
    expect(lines.join('\n')).not.toMatch(/turned off critique/);
  });
});
