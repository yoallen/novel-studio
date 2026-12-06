// Two small readings by the Sounding Board, each offered only when it is on: a reply to what she said about
// today's session (How Did Today Feel?), and what-if questions for a scene whose turn stands still. Each falls
// back to the rules-based answer when the Sounding Board cannot be reached. Questions, never verdicts.

import { Brain } from './brain.js';
import type { Collaborator, AiTool } from './ai.js';
import { checkinReply, type Feel } from './checkin.js';
import type { Continuity } from './continuity.js';
import { createHash } from 'node:crypto';

const clean = (t: string) => t.replace(/\s*\u2014\s*/g, ', ').trim();

const CHECKIN_TOOL: AiTool = {
  name: 'reply_to_checkin',
  description: 'A short, warm reply to the writer about the session she just finished.',
  input_schema: { type: 'object', properties: { reply: { type: 'string', description: 'Two to four plain sentences.' } }, required: ['reply'] },
};
const CHECKIN_SYSTEM = `You are the Sounding Board inside a novel-writing program, answering a writer who has just finished a writing session and said how it felt.
Answer what she actually said, in two to four plain sentences: first what the session held, then a real answer to her words, then, if it fits, one small idea for tomorrow.
Never judge or critique the draft. Never give writing notes. Never promise anything. Never use em dashes. Avoid stock phrases and words such as journey, unlock, leverage, robust, seamless, dive in, north star.
Speak to her directly and kindly, as a coach who has read her words closely. Do not invent facts about her book.`;

const WHATIF_TOOL: AiTool = {
  name: 'ask_what_if',
  description: 'Two or three what-if questions about how this scene could turn.',
  input_schema: { type: 'object', properties: { questions: { type: 'array', items: { type: 'string' }, description: 'Two or three questions, each one sentence starting "What if".' } }, required: ['questions'] },
};
const WHATIF_SYSTEM = `You are the Sounding Board inside a novel-writing program. A scene's Opening Value and Ending Value are the same, so the value at stake has not changed charge yet.
Ask two or three what-if questions, each one sentence beginning "What if", about how the stake could stand somewhere new by the end of the scene. Use only what the scene card and the pages say. Ask; never tell her what to do, never judge the scene, and never write prose for her. Never use em dashes.`;

const HOLES_TOOL: AiTool = {
  name: 'list_plot_questions',
  description: 'Places where the story may not add up, as questions for the author.',
  input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: {
    kind: { type: 'string', enum: ['A Motive in Question', 'Cause and Effect', 'Something Does Not Add Up'] },
    question: { type: 'string', description: 'One question to the author, naming who or what is involved.' },
    why: { type: 'string', description: 'One or two sentences on why a reader might stumble here.' },
    records: { type: 'array', items: { type: 'string' }, description: 'Exact titles of the records or scenes involved, as given.' },
  }, required: ['kind', 'question', 'why', 'records'] } } }, required: ['items'] },
};
const HOLES_SYSTEM = `You are the Sounding Board inside a novel-writing program, helping the author revise. Read what her Story Brain and scene plan record and find places the story may not add up: a character acting without a reason the story has given (A Motive in Question), an event with no cause or a cause with no effect (Cause and Effect), or anything else a careful reader would stumble on (Something Does Not Add Up).
List at most eight, the strongest first. Each is a question to the author, never a verdict: a hole may be a mystery she means. Use only what is given; never invent facts, and name records by their exact titles. Never suggest prose and never use em dashes. If you find nothing, return an empty list.`;

export class BoardReads {
  constructor(private brain: Brain, private ai: Collaborator) {}

  private on(projectId: string) { try { return this.ai.status(projectId).enabled && this.ai.status(projectId).keySet; } catch { return false; } }

  /** The Sounding Board's reply to How Did Today Feel?, or the coach's rules-based one. */
  async checkin(projectId: string, a: { feel: Feel | null; words: string; wrote: number; minutes: number; scene?: string | null; name?: string | null }) {
    const rules = checkinReply(a);
    if (!this.on(projectId) || !a.words.trim()) return { by: 'coach' as const, reply: rules };
    try {
      const content = [`Her name: ${a.name ?? 'not given'}`, `How it felt (her choice): ${a.feel ?? 'not chosen'}`, `New words written today: ${a.wrote}`, `Minutes in the program: ${a.minutes}`, a.scene ? `The scene she worked in: ${a.scene}` : '', '', 'What she said, in her words:', a.words.trim().slice(0, 4000)].filter(Boolean).join('\n');
      const out = await this.ai.callTool(projectId, { system: CHECKIN_SYSTEM, content, tool: CHECKIN_TOOL, maxTokens: 600 });
      const reply = clean(String(out?.reply ?? ''));
      return reply ? { by: 'board' as const, reply } : { by: 'coach' as const, reply: rules };
    } catch { return { by: 'coach' as const, reply: rules }; }
  }

  /** Ask the Sounding Board to look over the whole story for motive and cause-and-effect holes. */
  async holes(projectId: string, continuity: Continuity, scenes: string[]) {
    if (!this.on(projectId)) return;
    const content = [this.ai.context(projectId), '', 'THE SCENES IN ORDER:', ...scenes.map((x, i) => `${i + 1}. ${x}`)].join('\n').slice(0, 120_000);
    const out = await this.ai.callTool(projectId, { system: HOLES_SYSTEM, content, tool: HOLES_TOOL, maxTokens: 2500 });
    const kinds = ['A Motive in Question', 'Cause and Effect', 'Something Does Not Add Up'];
    const items = ((out?.items as Record<string, unknown>[] | undefined) ?? []).slice(0, 8).map((x) => {
      const question = clean(String(x.question ?? '')); const why = clean(String(x.why ?? ''));
      return { key: `board:${createHash('sha1').update(question.toLowerCase()).digest('hex').slice(0, 16)}`, kind: kinds.includes(String(x.kind)) ? String(x.kind) : 'Something Does Not Add Up', question, why, records: ((x.records as unknown[]) ?? []).map(String).slice(0, 6) };
    }).filter((x) => x.question);
    const p = this.brain.project(projectId);
    this.brain.updateProject(projectId, { profile: { ...p.profile, board_holes: { at: new Date().toISOString(), items } } }, undefined, undefined, 'Plot Holes: the Sounding Board looked over the story');
    void continuity;
  }

  /** What-if questions for a scene card whose turn stands still. */
  async whatIf(cardId: string) {
    const card = this.brain.element(cardId);
    const projectId = card.project_id as string;
    if (!this.on(projectId)) return { questions: [] as string[] };
    const val = (f: string) => { const v = this.brain.field(cardId, f); const x = v.current ?? v.latest; return typeof x?.value === 'string' ? x.value : ''; };
    const content = [
      this.ai.context(projectId, cardId),
      '', `SCENE CARD: ${card.title}`,
      `What's at Stake in This Scene: ${val('stake') || 'not written'}`, `Opening Value: ${val('value_start')}`, `Ending Value: ${val('value_end')}`,
      `What This Scene Must Do: ${val('purpose') || 'not written'}`, `The Conflict: ${val('conflict') || 'not written'}`, `What Turns It: ${val('turning_point') || 'not written'}`,
    ].join('\n');
    const out = await this.ai.callTool(projectId, { system: WHATIF_SYSTEM, content, tool: WHATIF_TOOL, maxTokens: 800 });
    const questions = ((out?.questions as unknown[] | undefined) ?? []).map((q) => clean(String(q))).filter((q) => /^what if/i.test(q)).slice(0, 3);
    return { questions };
  }
}
