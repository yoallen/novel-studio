// The Sounding Board's part of New on Your Pages (Yolanda, 2026-12-02 and 12-03).
// When the Sounding Board is on and she has chosen to share her pages, it reads the pages she just wrote and offers
// what is new for her Story Brain: new people, places and things, other names for people she has, facts, beliefs,
// threads, places where her pages answered her plan, and places where her pages went another way.
//
// It brings nothing about any book with it. Everything it knows comes from her records and her pages, and where
// something it needs is not set (whose eyes a chapter is in), it asks. Every offer carries the exact words from her
// page that it came from, and the program checks those words are really there before she sees anything (R-A-008).
// Nothing is added until she says so (R-A-024, R-A-029, R-A-060). An answered offer never comes back (R-A-006).
// A difference from the plan is never a mistake: she chooses Update the Plan, Keep the Plan or I'm Not Sure Yet (R-A-040).

import { createHash } from 'node:crypto';
import { Store, Row, ValidationError } from './store.js';
import { Brain } from './brain.js';
import type { Collaborator, AiTool } from './ai.js';
import type { Found } from './found.js';
import type { Continuity } from './continuity.js';
import { settingsOf } from './settings.js';

export const PAGE_GROUPS = ['new_character', 'new_place', 'new_object', 'other_name', 'fact', 'belief', 'thread', 'question', 'answered', 'another_way', 'plan_met'] as const;
export type PageGroup = (typeof PAGE_GROUPS)[number];

type PovChapter = { id: string; title: string; pov: { id: string; title: string } | null; scenes: { id: string; pov: { id: string; title: string } | null; person?: string | null }[] };
export interface NarratorQuestion { chapterId: string; chapterTitle: string; candidates: { id: string; title: string }[]; quote: string; personKnown: boolean }
export interface PageReading {
  state: 'read' | 'off' | 'no-pages' | 'nothing-new';
  why?: string;
  narrators: NarratorQuestion[];
  offers: ReturnType<Brain['proposal']>[];
  passing: string[];
}

const TOOL: AiTool = {
  name: 'report_pages',
  description: 'Report what is new on the author\'s pages for the Story Brain. Every offer must carry an exact quote copied from the pages.',
  input_schema: {
    type: 'object',
    properties: {
      narrators: {
        type: 'array',
        description: 'Only for chapters listed as "viewpoint not set". Never guess: give the characters the pages point to, and the words that point there.',
        items: { type: 'object', properties: { chapter_id: { type: 'string' }, candidate_ids: { type: 'array', items: { type: 'string' } }, quote: { type: 'string' } }, required: ['chapter_id', 'candidate_ids', 'quote'] },
      },
      offers: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            group: { type: 'string', enum: [...PAGE_GROUPS] },
            scene_id: { type: 'string' },
            quote: { type: 'string', description: 'Exact words copied from the page, 4 to 30 words.' },
            title: { type: 'string', description: 'new_character, new_place, new_object, thread, question: the name, or the thread or question in a short line.' },
            description: { type: 'string', description: 'One or two sentences, only what the page says.' },
            element_id: { type: 'string', description: 'The record this is about. For a belief: the character who holds it. For answered, another_way and plan_met: the plan record.' },
            field: { type: 'string', description: 'For fact, belief, answered, another_way, plan_met: one of the field keys listed for that kind of record.' },
            value: { type: 'string', description: 'For fact and belief: the fact or belief in plain words. For answered and another_way: what the pages say, written as the plan would say it.' },
            name: { type: 'string', description: 'For other_name: the other name.' },
            who_id: { type: 'string', description: 'For other_name: the character who uses the name, if one does.' },
            who: { type: 'string', description: 'For other_name when no single character uses it: who does, in a few words (for example "The residents").' },
            how: { type: 'string', description: 'For other_name: how or when the name is used, in a few words, only from the page.' },
          },
          required: ['group', 'scene_id', 'quote'],
        },
      },
      mentioned_in_passing: { type: 'array', items: { type: 'string' }, description: 'Capitalized words on the pages that are not people, places or things in this story: brands, celebrities, songs, shows, products, jokes.' },
    },
    required: ['offers'],
  },
};

const SYSTEM = [
  'You are the Sounding Board inside a novel-writing program. You are reading pages the author just wrote, to offer what is new for the author\'s Story Brain, the program\'s record of the story.',
  'You are not an editor. Never comment on the writing, spelling, sentences or word choice. Never call anything a mistake or a continuity error.',
  'Rules you never break:',
  '- Only what is on these pages. Every offer carries an exact quote copied from the pages. Never invent, never fill a gap, never guess.',
  '- You bring nothing about this book with you. Use only the records and pages given.',
  '- Whose eyes: use the VIEWPOINT section. A first-person "I" belongs to that chapter\'s narrator and never carries into another chapter. If a chapter\'s viewpoint is not set, do not assume one: add it to narrators with the characters the pages point to, and offer no "I" facts from that chapter.',
  '- A character\'s opinion, suspicion or judgment of someone else is a belief, held by that character. Offer it as a belief on the holder\'s record, phrased "About <name>: ...". Never as a fact about the other person.',
  '- A character whose viewpoint the author is holding back (see "Viewpoint withheld until" in the records) has no thoughts on the page before then. Offer nothing as that character\'s thoughts or motives. If something might be a hint the author planted, offer a question asking the author, never a conclusion.',
  '- Do not offer anything the records already hold: names and other names already listed, facts already recorded.',
  '- Other names: a name, nickname or title used for someone the author already has a record for (including how someone pronounces or spells it). Say who uses it and how. Generic endearments (baby, honey, sweetie, darling) are not other names. A pet name one character keeps for one person can be.',
  '- Brands, products, celebrities, songs, shows, jokes and similes are not part of the story: list them under mentioned_in_passing, never as offers.',
  '- The plan is a guide, not a guard. Compare the pages only with what the records say. "answered": a plan field that is open or blank and these pages answer it. "another_way": the pages clearly do something different from what a plan field says. Two things that can both be true are not a difference. "plan_met": the pages do a job a plan field asks for, worth telling the author once. Field keys must come from the field lists given.',
  '- Threads: a pattern or connection on these pages the author may want to follow, said in neutral words as something to consider. Questions: something the pages leave genuinely unclear that a record would need (who someone is, how many). Ask; do not guess.',
  '- Be selective. Offer only what a good assistant would think worth saying out loud. No more than about twenty offers in all.',
  '- Plain words. No em dashes.',
].join('\n');

const norm = (s: string) => s.toLowerCase().replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();

export class PageReader {
  constructor(private store: Store, private brain: Brain, private ai: Collaborator, private found: Found, private continuity: Continuity) {}

  /** Whether the Sounding Board may read her pages for this novel, and if not, why, in her words. */
  allowed(projectId: string): { ok: boolean; why?: string } {
    const s = this.ai.status(projectId);
    if (!s.enabled) return { ok: false, why: 'off' };
    if (!s.shareManuscript) return { ok: false, why: 'pages-not-shared' };
    if (!s.keySet) return { ok: false, why: 'no-key' };
    return { ok: true };
  }

  private scope(projectId: string, scope: { scene?: string; chapter?: string; since?: boolean }): Row[] {
    const base = `SELECT s.id, s.title, s.text, s.chapter_id, c.title AS chapter_title, c.position AS cpos, s.position AS spos FROM scenes s JOIN chapters c ON c.id=s.chapter_id WHERE s.project_id=? AND s.deleted_at IS NULL AND c.deleted_at IS NULL`;
    let rows: Row[];
    if (scope.scene) rows = this.store.db.prepare(`${base} AND s.id=?`).all(projectId, scope.scene) as Row[];
    else if (scope.chapter) rows = this.store.db.prepare(`${base} AND s.chapter_id=?`).all(projectId, scope.chapter) as Row[];
    else if (scope.since) {
      const seen = settingsOf(this.brain.project(projectId).profile).foundSeenAt;
      rows = (seen ? this.store.db.prepare(`${base} AND s.updated_at > ?`).all(projectId, seen) : this.store.db.prepare(base).all(projectId)) as Row[];
    } else rows = this.store.db.prepare(base).all(projectId) as Row[];
    return rows.sort((a, b) => (a.cpos as number) - (b.cpos as number) || (a.spos as number) - (b.spos as number));
  }

  /** What she has already had read, so the same words are never read (or paid for) twice. */
  private readMap(projectId: string): Record<string, string> {
    const r = this.store.db.prepare('SELECT value_json FROM settings WHERE key=?').get(`pages_read:${projectId}`) as Row | undefined;
    return r ? JSON.parse(r.value_json as string) as Record<string, string> : {};
  }
  private saveRead(projectId: string, map: Record<string, string>) {
    this.store.db.prepare('INSERT INTO settings(key,value_json) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json').run(`pages_read:${projectId}`, JSON.stringify(map));
  }
  static LIMIT = 300_000;
  private static hash(text: string) { return createHash('sha256').update(text).digest('hex').slice(0, 24); }

  /** Read the pages in scope and turn what is new into suggestions that wait for her. */
  async read(projectId: string, scope: { scene?: string; chapter?: string; since?: boolean; again?: boolean }): Promise<PageReading> {
    const empty = { narrators: [], offers: [], passing: [] };
    const ok = this.allowed(projectId);
    if (!ok.ok) return { state: 'off', why: ok.why, ...empty };
    const all = this.scope(projectId, scope).filter((r) => String(r.text ?? '').trim());
    if (!all.length) return { state: 'no-pages', ...empty };
    const read = this.readMap(projectId);
    const changed = scope.again ? all : all.filter((r) => read[r.id as string] !== PageReader.hash(String(r.text)));
    // A long stretch is read in parts, in story order; what is left is read next time.
    let size = 0;
    const rows = changed.filter((r) => (size += String(r.text).length) <= PageReader.LIMIT || r === changed[0]);
    if (!rows.length) return { state: 'nothing-new', ...empty, offers: this.waiting(projectId) };

    const pov = this.continuity.povCoverage(projectId) as { default?: { person?: string | null; tense?: string | null }; chapters: PovChapter[] };
    const chapterIds = [...new Set(rows.map((r) => r.chapter_id as string))];
    const chapters = pov.chapters.filter((c) => chapterIds.includes(c.id));
    const fieldList = (kind: string) => this.brain.fieldsFor(projectId, kind).map((d) => `${d.field} (${d.label})`).join(', ');
    const planKinds = [...new Set(this.brain.elements(projectId).map((e) => e.kind as string))].filter((k) => !['thought', 'scene_plan'].includes(k));

    const content = [
      this.ai.context(projectId),
      '',
      'EVERY RECORD BY NAME, with its id and any other names already recorded (do not offer these names again; use these ids):',
      ...this.brain.elements(projectId).filter((e) => !['thought', 'scene_plan', 'beat', 'interview'].includes(e.kind as string)).map((e) => {
        const also = e.kind === 'character' ? this.brain.alsoCalled(e.id as string) : [];
        return `- [${e.id}] ${e.kind}: ${e.title}${also.length ? `; also called ${also.map((a) => `${a.name}${a.who ? ` (by ${a.who})` : ''}`).join(', ')}` : ''}`;
      }),
      '',
      'FIELD KEYS BY KIND OF RECORD (use these exact keys):',
      ...planKinds.map((k) => `- ${k}: ${fieldList(k)}`),
      '',
      'VIEWPOINT, as the author has set it:',
      ...chapters.flatMap((c) => {
        const person = (x: { person?: string | null }) => (x.person ? `, ${x.person}` : '');
        if (c.pov) return [`- Chapter "${c.title}" [${c.id}]: viewpoint ${c.pov.title} [${c.pov.id}]${person(c.scenes[0] ?? {})}`];
        const read = c.scenes.filter((x) => rows.some((r) => r.id === x.id));
        if (read.length && read.every((x) => x.pov)) return read.map((x) => `- Chapter "${c.title}" [${c.id}], scene [${x.id}]: viewpoint ${x.pov!.title} [${x.pov!.id}]${person(x)}`);
        return [`- Chapter "${c.title}" [${c.id}]: viewpoint not set${person(c.scenes[0] ?? {})}`];
      }),
      '',
      'THE PAGES (read these; quote them exactly):',
      ...rows.map((r) => `\n=== Chapter "${r.chapter_title}" [${r.chapter_id}], scene "${r.title}" [${r.id}] ===\n${String(r.text)}`),
    ].join('\n');

    const out = await this.ai.callTool(projectId, { system: SYSTEM, content, tool: TOOL, maxTokens: 12000 });
    if (!out) throw new ValidationError('The Sounding Board did not finish reading. Try again in a minute.');
    const before = new Set(this.waiting(projectId).map((p) => p.id as string));
    const result = this.check(projectId, rows, chapters, out);
    for (const r of rows) read[r.id as string] = PageReader.hash(String(r.text));
    this.saveRead(projectId, read);
    // What this reading found. Anything older still waits in Suggestions Waiting.
    return { state: 'read', ...result, offers: this.waiting(projectId).filter((p) => !before.has(p.id as string)) };
  }

  /** Every offer from her pages still waiting for her, oldest first. */
  waiting(projectId: string) {
    return [...this.brain.proposals(projectId, 'pending'), ...this.brain.proposals(projectId, 'deferred')]
      .filter((p) => p.target.from === 'pages').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }

  /** The program checks every part of the answer before she sees it, and turns what passes into suggestions. */
  check(projectId: string, rows: Row[], chapters: PovChapter[], out: Record<string, unknown>) {
    const texts = new Map(rows.map((r) => [r.id as string, norm(String(r.text))]));
    const titles = new Map(rows.map((r) => [r.id as string, String(r.title ?? '')]));
    const known = this.found.known(projectId);
    const notNames = new Set(settingsOf(this.brain.project(projectId).profile).notNames.map((n) => n.toLowerCase()));
    const ids = new Set(this.brain.elements(projectId).map((e) => e.id as string));
    const kindOf = (id: string) => String(this.store.get('elements', id)?.kind ?? '');
    const fieldOk = (id: string, field: string) => this.brain.fieldsFor(projectId, kindOf(id), { all: true }).some((d) => d.field === field);
    const earlier = this.brain.proposals(projectId).filter((p) => p.target.from === 'pages');
    const seen = new Set(earlier.map((p) => this.key(p.kind as string, p.target, p.after)));

    // Where the quote really is. The scene the Sounding Board named first, then any page read.
    const locate = (sceneId: string, quote: string): string | null => {
      const q = norm(quote);
      if (q.length < 3) return null;
      if (texts.get(sceneId)?.includes(q)) return sceneId;
      for (const [id, t] of texts) if (t.includes(q)) return id;
      return null;
    };

    const narrators: NarratorQuestion[] = [];
    const unset = new Set(chapters.filter((c) => !c.pov && !c.scenes.filter((x) => rows.some((r) => r.id === x.id)).every((x) => x.pov)).map((c) => c.id));
    for (const n of (out.narrators as Record<string, unknown>[] | undefined) ?? []) {
      const cid = String(n.chapter_id ?? '');
      if (!unset.has(cid) || narrators.some((x) => x.chapterId === cid)) continue;
      const cands = ((n.candidate_ids as string[] | undefined) ?? []).filter((id) => ids.has(id) && kindOf(id) === 'character');
      const quote = String(n.quote ?? '');
      const where = rows.find((r) => r.chapter_id === cid && texts.get(r.id as string)?.includes(norm(quote)));
      const ch = chapters.find((c) => c.id === cid)!;
      narrators.push({ chapterId: cid, chapterTitle: ch.title, candidates: cands.map((id) => ({ id, title: String(this.store.get('elements', id)?.title ?? '') })), quote: where ? quote : '', personKnown: false });
    }

    const made = new Set<string>();
    for (const o of (out.offers as Record<string, unknown>[] | undefined) ?? []) {
      const group = String(o.group ?? '') as PageGroup;
      if (!PAGE_GROUPS.includes(group)) continue;
      const quote = String(o.quote ?? '').trim();
      const sceneId = locate(String(o.scene_id ?? ''), quote);
      if (!sceneId) continue; // not on her pages: never shown (R-A-008)
      const base = { from: 'pages', group, quote, sceneId, bornIn: { sceneId, title: titles.get(sceneId) ?? '' } };
      const el = String(o.element_id ?? '');
      let kind: 'statement' | 'element' | 'alias' | 'note';
      let target: Record<string, unknown>;
      let after: unknown;
      let before: unknown;
      if (group === 'new_character' || group === 'new_place' || group === 'new_object') {
        const title = String(o.title ?? '').trim();
        if (!title || known.has(title.toLowerCase()) || notNames.has(title.toLowerCase())) continue;
        kind = 'element'; target = base;
        after = { kind: group === 'new_character' ? 'character' : group === 'new_place' ? 'location' : 'object', title, body: String(o.description ?? '').trim() };
      } else if (group === 'other_name') {
        const name = String(o.name ?? o.title ?? '').trim();
        if (!name || !ids.has(el) || this.brain.alsoCalled(el).some((a) => a.name.toLowerCase() === name.toLowerCase())) continue;
        if (String(this.store.get('elements', el)?.title ?? '').toLowerCase() === name.toLowerCase()) continue;
        const whoId = ids.has(String(o.who_id ?? '')) ? String(o.who_id) : null;
        kind = 'alias'; target = { ...base, elementId: el };
        after = { name, whoId, who: whoId ? String(this.store.get('elements', whoId)?.title ?? '') : String(o.who ?? '').trim(), how: String(o.how ?? '').trim() };
      } else if (group === 'fact' || group === 'belief') {
        const field = group === 'belief' ? 'beliefs' : String(o.field ?? '');
        const value = String(o.value ?? '').trim();
        if (!ids.has(el) || !value || !fieldOk(el, field)) continue;
        const fv = this.brain.field(el, field);
        if ([...fv.currentAll, ...fv.possibilities, ...fv.history].some((s) => norm(String(s.value ?? '')) === norm(value))) continue;
        kind = 'statement'; target = { ...base, elementId: el, field }; after = { value };
      } else if (group === 'thread' || group === 'question') {
        const title = String(o.title ?? '').trim();
        if (!title) continue;
        kind = 'element'; target = base;
        after = { kind: group === 'thread' ? 'idea' : 'question', title: title.slice(0, 120), body: [title, String(o.description ?? '').trim()].filter(Boolean).join('\n\n') };
      } else {
        // answered, another_way, plan_met: measured against what her records actually say, not what the reply says they say.
        const field = String(o.field ?? '');
        if (!ids.has(el) || !fieldOk(el, field)) continue;
        const view = this.brain.field(el, field);
        const planned = view.current ?? view.latest ?? null;
        const plan = planned && planned.value != null && String(planned.value).trim() && planned.status !== 'unanswered' ? String(planned.value) : null;
        const value = String(o.value ?? '').trim();
        if (group === 'answered') { if (plan || !value) continue; kind = 'statement'; target = { ...base, elementId: el, field }; after = { value }; }
        else if (group === 'another_way') { if (!plan || !value) continue; kind = 'statement'; target = { ...base, elementId: el, field }; before = { value: plan }; after = { value }; }
        else { if (!plan) continue; kind = 'note'; target = { ...base, elementId: el, field }; after = { text: String(o.description ?? o.value ?? '').trim() || 'Your pages do what the plan asks here.' }; before = { value: plan }; }
      }
      // Words for the screen: whose record, and the field's name as the record shows it.
      if (target.elementId) {
        target.elementTitle = String(this.store.get('elements', target.elementId as string)?.title ?? '');
        if (target.field) target.fieldLabel = this.brain.fieldsFor(projectId, kindOf(target.elementId as string), { all: true }).find((d) => d.field === target.field)?.label ?? String(target.field);
      }
      const k = this.key(kind, target, after);
      if (seen.has(k) || made.has(k)) continue;
      made.add(k);
      this.brain.propose(projectId, { origin: 'Sounding Board', kind, target, after, before, rationale: '' });
    }

    // Mentioned in passing: only words really on her pages, and never something offered as a record in this same reading.
    const offered = new Set([...made].map((k) => k.split('|')[4]));
    const onPage = (x: string) => [...texts.values()].some((t) => t.includes(norm(x)));
    const passing = [...new Set(((out.mentioned_in_passing as string[] | undefined) ?? []).map((x) => String(x).trim()).filter((x) => x && onPage(x) && !offered.has(norm(x)) && !known.has(x.toLowerCase()) && !notNames.has(x.toLowerCase())))];
    return { narrators, passing };
  }

  /** One offer, said once: the same thing about the same record is never offered twice (R-A-006). */
  private key(kind: string, target: Record<string, unknown>, after: unknown) {
    const a = (after ?? {}) as Record<string, unknown>;
    const what = norm(String(a.title ?? a.name ?? a.value ?? a.text ?? ''));
    return [kind, target.group, target.elementId ?? '', target.field ?? '', what].join('|');
  }

  /** Her answer to "Whose eyes is this chapter in?", kept where the program keeps viewpoint, so it is asked once. */
  setNarrator(chapterId: string, input: { povElementId: string | null; person?: string | null }) {
    const pov: Record<string, unknown> = {};
    if (input.person) pov.person = input.person;
    return this.continuity.setChapterPov(chapterId, { povElementId: input.povElementId, ...(input.person ? { pov } : {}) });
  }
}
