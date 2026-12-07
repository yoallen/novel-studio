import type { Store, Row } from './store.js';
import { ValidationError, NotFoundError } from './store.js';
import type { Manuscript } from './manuscript.js';
import { kindOf } from '../kinds.js';

// Nonfiction and publications. One table, `press`, keeps:
//   - a card for each unit: the article card for a piece, the issue card for an issue, the chapter card for a
//     nonfiction chapter (unit_id = the scene or chapter);
//   - the lists a project keeps (list_key): departments, corrections, bibliography, permissions, real people,
//     index terms, and the book proposal.
// Everything here is the writer's own record. Nothing is sent anywhere.

const ID = () => Math.random().toString(36).slice(2, 10);
const s = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const b = (v: unknown) => v === true;
const arr = <T>(v: unknown, f: (x: any) => T, max = 300): T[] => (Array.isArray(v) ? v.slice(0, max).map(f) : []);
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export const PIECE_STATUSES = ['idea', 'pitched', 'assigned', 'drafted', 'edited', 'fact_checked', 'ready', 'published'] as const;
export const PIECE_STATUS_NAMES: Record<string, string> = { idea: 'Idea', pitched: 'Pitched', assigned: 'Assigned', drafted: 'Drafted', edited: 'Edited', fact_checked: 'Fact-Checked', ready: 'Ready', published: 'Published' };
export const ISSUE_STATUSES = ['planning', 'in_progress', 'ready', 'sent'] as const;
export const ISSUE_STATUS_NAMES: Record<string, string> = { planning: 'Planning', in_progress: 'In Progress', ready: 'Ready', sent: 'Sent' };
// Where the writer is in the writing, apart from where the piece is in the newsroom.
export const WRITING_STAGES = ['prewriting', 'research', 'organizing', 'drafting', 'revising', 'editing', 'proofreading'] as const;
export const WRITING_STAGE_NAMES: Record<string, string> = { prewriting: 'Prewriting and Discovery', research: 'Research', organizing: 'Organizing', drafting: 'Drafting', revising: 'Revising', editing: 'Editing', proofreading: 'Proofreading' };
export const PURPOSES = ['explore', 'inform', 'persuade', 'entertain', 'reflect', 'connect', 'act'] as const;
export const PERMISSION_STATUSES = ['needed', 'requested', 'granted', 'not_needed', 'denied'] as const;
export const CONSENT_STATUSES = ['not_asked', 'asked', 'yes', 'no', 'not_needed'] as const;

export interface Piece {
  headline: string; dek: string; angle: string; lede: string; nutGraf: string; kicker: string;
  shape: string; department: string; status: string; deadline: string; assignedWords: number; byline: string; tags: string[];
  sources: { id: string; name: string; role: string; how: string; onRecord: boolean }[];
  quotes: { id: string; text: string; who: string; when: string; verified: boolean }[];
  claims: { id: string; text: string; source: string; verified: boolean }[];
  checkedLinks: string[];
  /** The writer's thinking before the writing: what prompted it, what it argues, against what, and for whom. */
  // The heart of the piece is kept as `thesis` whatever drives it: a thesis, a question, what the reader needs, an idea.
  thinking: Record<string, string> & { terms: { id: string; word: string; means: string }[] };
  /** What the piece should do for the reader, and who it is for. */
  purposes: string[]; reader: string;
  /** Other ways into the same subject, each as a kind of piece. */
  angles: { id: string; kind: string; angle: string }[];
  /** Where it ran, for the archive. */
  publishedUrl: string; publishedOn: string;
  stage: string;
  /** The piece's moves in order, each with what goes there. */
  outline: { id: string; move: string; note: string }[];
  /** Other kinds this piece has something of: a piece can live where several forms meet. */
  alsoKinds: string[];
  /** The stages she has worked in, in the order she first reached them. The process is not a straight line. */
  stagesDone: string[];
  /** Ideas she found in her own draft, each with a question to explore when she revises. */
  ideas: { id: string; idea: string; question: string }[];
  /** Where she used each craft move, by move. */
  craft: Record<string, string>;
  /** Versions she kept, word for word, so a first draft is never overwritten. */
  kept: { id: string; name: string; at: string; words: number; text: string }[];
  /** Deeper questions she forms herself, each with the technique she used. */
  questions: { id: string; technique: string; q: string }[];
  /** Her answers to the questions to think with, by question key. */
  asked: Record<string, string>;
}
export interface Issue { date: string; theme: string; status: string; subject: string; preview: string; note: string }
export interface ChapterCard { promise: string; takeaway: string; questions: string[]; summary: string; notes: { id: string; phrase: string; note: string }[] }

export function cleanPiece(v: any): Piece {
  return {
    headline: s(v?.headline, 300), dek: s(v?.dek, 600), angle: s(v?.angle, 600), lede: s(v?.lede, 3000), nutGraf: s(v?.nutGraf, 3000), kicker: s(v?.kicker, 3000),
    shape: s(v?.shape, 40), department: s(v?.department, 120), status: PIECE_STATUSES.includes(v?.status) ? v.status : 'idea', deadline: date(v?.deadline),
    assignedWords: Math.max(0, Math.min(200_000, Math.round(Number(v?.assignedWords) || 0))), byline: s(v?.byline, 200),
    tags: arr(v?.tags, (t) => s(t, 60).trim(), 30).filter(Boolean),
    sources: arr(v?.sources, (x) => ({ id: s(x?.id, 20) || ID(), name: s(x?.name, 200), role: s(x?.role, 300), how: s(x?.how, 300), onRecord: x?.onRecord !== false })),
    quotes: arr(v?.quotes, (x) => ({ id: s(x?.id, 20) || ID(), text: s(x?.text, 3000), who: s(x?.who, 200), when: s(x?.when, 120), verified: b(x?.verified) })),
    claims: arr(v?.claims, (x) => ({ id: s(x?.id, 20) || ID(), text: s(x?.text, 2000), source: s(x?.source, 600), verified: b(x?.verified) })),
    checkedLinks: arr(v?.checkedLinks, (x) => s(x, 2000), 500).filter(Boolean),
    thinking: {
      ...Object.fromEntries(Object.entries(typeof v?.thinking === 'object' && v?.thinking ? v.thinking : {}).filter(([k, x]) => k !== 'terms' && typeof x === 'string' && /^[a-z]{1,30}$/i.test(k)).slice(0, 40).map(([k, x]) => [k, s(x, 8000)])),
      terms: arr(v?.thinking?.terms, (x) => ({ id: s(x?.id, 20) || ID(), word: s(x?.word, 120), means: s(x?.means, 2000) }), 30),
    } as Piece['thinking'],
    purposes: arr(v?.purposes, (x) => ((PURPOSES as readonly string[]).includes(x) ? x : ''), 7).filter(Boolean),
    reader: s(v?.reader, 2000),
    angles: arr(v?.angles, (x) => ({ id: s(x?.id, 20) || ID(), kind: s(x?.kind, 40), angle: s(x?.angle, 2000) }), 30),
    publishedUrl: s(v?.publishedUrl, 2000), publishedOn: date(v?.publishedOn),
    stage: WRITING_STAGES.includes(v?.stage) ? v.stage : 'prewriting',
    alsoKinds: arr(v?.alsoKinds, (x) => s(x, 40), 8).filter(Boolean),
    stagesDone: arr(v?.stagesDone, (x) => ((WRITING_STAGES as readonly string[]).includes(x) ? x : ''), 7).filter(Boolean),
    ideas: arr(v?.ideas, (x) => ({ id: s(x?.id, 20) || ID(), idea: s(x?.idea, 600), question: s(x?.question, 2000) }), 40),
    craft: Object.fromEntries(Object.entries(typeof v?.craft === 'object' && v?.craft ? v.craft : {}).filter(([k]) => /^[a-z]{1,30}$/i.test(k)).slice(0, 30).map(([k, x]) => [k, s(x, 3000)])),
    kept: arr(v?.kept, (x) => ({ id: s(x?.id, 20) || ID(), name: s(x?.name, 120), at: s(x?.at, 40), words: Math.max(0, Math.round(Number(x?.words) || 0)), text: s(x?.text, 300_000) }), 30),
    questions: arr(v?.questions, (x) => ({ id: s(x?.id, 20) || ID(), technique: s(x?.technique, 40), q: s(x?.q, 2000) }), 60),
    outline: arr(v?.outline, (x) => ({ id: s(x?.id, 20) || ID(), move: s(x?.move, 200), note: s(x?.note, 5000) }), 60),
    asked: Object.fromEntries(Object.entries(typeof v?.asked === 'object' && v?.asked ? v.asked : {}).slice(0, 100).map(([k, x]) => [k.slice(0, 40), s(x, 5000)])),
  };
}
export function cleanIssue(v: any): Issue {
  return { date: date(v?.date), theme: s(v?.theme, 300), status: ISSUE_STATUSES.includes(v?.status) ? v.status : 'planning', subject: s(v?.subject, 200), preview: s(v?.preview, 300), note: s(v?.note, 3000) };
}
export function cleanChapter(v: any): ChapterCard {
  return { promise: s(v?.promise, 1000), takeaway: s(v?.takeaway, 1000), questions: arr(v?.questions, (q) => s(q, 600), 40).filter((q) => q.trim()), summary: s(v?.summary, 3000), notes: arr(v?.notes, (x) => ({ id: s(x?.id, 20) || ID(), phrase: s(x?.phrase, 300), note: s(x?.note, 3000) }), 500) };
}

const LISTS: Record<string, (v: any) => unknown> = {
  departments: (v) => arr(v, (x) => s(x, 120).trim(), 40).filter(Boolean),
  corrections: (v) => arr(v, (x) => ({ id: s(x?.id, 20) || ID(), date: date(x?.date), where: s(x?.where, 300), wrong: s(x?.wrong, 1000), right: s(x?.right, 1000) }), 500),
  bibliography: (v) => arr(v, (x) => ({ id: s(x?.id, 20) || ID(), entry: s(x?.entry, 1000) }), 1000),
  permissions: (v) => arr(v, (x) => ({ id: s(x?.id, 20) || ID(), item: s(x?.item, 600), kind: s(x?.kind, 40), source: s(x?.source, 600), holder: s(x?.holder, 300), status: PERMISSION_STATUSES.includes(x?.status) ? x.status : 'needed', notes: s(x?.notes, 1000) }), 500),
  realPeople: (v) => arr(v, (x) => ({ id: s(x?.id, 20) || ID(), name: s(x?.name, 200), appearsAs: s(x?.appearsAs, 200), consent: CONSENT_STATUSES.includes(x?.consent) ? x.consent : 'not_asked', notes: s(x?.notes, 1000) }), 500),
  indexTerms: (v) => arr(v, (x) => s(x, 120).trim(), 500).filter(Boolean),
  masthead: (v) => ({
    kit: s(v?.kit, 40), type: s(v?.type, 40), frequency: ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'occasional'].includes(v?.frequency) ? v.frequency : '',
    audience: s(v?.audience, 2000), promise: s(v?.promise, 2000), voice: s(v?.voice, 2000), tagline: s(v?.tagline, 200), publisher: s(v?.publisher, 200),
    delivery: arr(v?.delivery, (x) => (['email', 'print', 'web', 'social'].includes(x) ? x : ''), 4).filter(Boolean),
    naming: v?.naming === 'volume' ? 'volume' : 'number', volume: Math.max(1, Math.min(999, Math.round(Number(v?.volume) || 1))),
    issueWords: Math.max(0, Math.min(500_000, Math.round(Number(v?.issueWords) || 0))), pieceWords: Math.max(0, Math.min(100_000, Math.round(Number(v?.pieceWords) || 0))),
  }),
  // A nonfiction book's plan: the kit it started from, who it is for, what they take away, why the author, and what it leaves out.
  bookPlan: (v) => ({ kit: s(v?.kit, 40), reader: s(v?.reader, 2000), takeaway: s(v?.takeaway, 2000), why: s(v?.why, 2000), leaveOut: s(v?.leaveOut, 2000) }),
  // A publication's media kit: what it says about itself to readers, sponsors and partners.
  mediaKit: (v) => ({
    pitch: s(v?.pitch, 600), about: s(v?.about, 8000), welcome: s(v?.welcome, 5000), readers: s(v?.readers, 3000),
    count: s(v?.count, 60), openRate: s(v?.openRate, 60), countedOn: date(v?.countedOn),
    rates: arr(v?.rates, (x) => ({ id: s(x?.id, 20) || ID(), what: s(x?.what, 300), price: s(x?.price, 60), notes: s(x?.notes, 600) }), 30),
    partners: s(v?.partners, 3000), contact: s(v?.contact, 600),
  }),
  proposal: (v) => ({
    overview: s(v?.overview, 8000), audience: s(v?.audience, 3000), platform: s(v?.platform, 5000), about: s(v?.about, 3000), marketing: s(v?.marketing, 5000),
    comps: arr(v?.comps, (x) => ({ id: s(x?.id, 20) || ID(), title: s(x?.title, 200), author: s(x?.author, 200), year: s(x?.year, 10), how: s(x?.how, 1000) }), 20),
    sampleChapterId: s(v?.sampleChapterId, 64),
  }),
};
export const LIST_KEYS = Object.keys(LISTS);

export class Press {
  constructor(private store: Store, private ms: Manuscript) {}

  private row(projectId: string, unitId: string | null, key: string) {
    return this.store.db.prepare(`SELECT * FROM press WHERE project_id=? AND ${unitId ? 'unit_id=?' : 'unit_id IS NULL'} AND list_key=? AND deleted_at IS NULL`).get(...(unitId ? [projectId, unitId, key] : [projectId, key])) as Row | undefined;
  }
  private put(projectId: string, unitId: string | null, key: string, data: unknown, reason: string) {
    const cur = this.row(projectId, unitId, key);
    return this.store.batch({ projectId, actor: 'author', reason }, (w) => cur
      ? w.update('press', cur.id as string, { data_json: JSON.stringify(data) })
      : w.insert('press', { project_id: projectId, unit_id: unitId, list_key: key, data_json: JSON.stringify(data) }));
  }
  private read<T>(projectId: string, unitId: string | null, key: string, clean: (v: any) => T): T {
    const r = this.row(projectId, unitId, key);
    try { return clean(r ? JSON.parse(r.data_json as string) : {}); } catch { return clean({}); }
  }
  private projectOfScene(sceneId: string) {
    const r = this.store.db.prepare('SELECT c.project_id AS p FROM scenes s JOIN chapters c ON c.id=s.chapter_id WHERE s.id=? AND s.deleted_at IS NULL').get(sceneId) as { p: string } | undefined;
    if (!r) throw new NotFoundError('piece'); return r.p;
  }
  private projectOfChapter(chapterId: string) {
    const r = this.store.db.prepare('SELECT project_id AS p FROM chapters WHERE id=? AND deleted_at IS NULL').get(chapterId) as { p: string } | undefined;
    if (!r) throw new NotFoundError('chapter'); return r.p;
  }
  kind(projectId: string) {
    const r = this.store.db.prepare('SELECT profile_json FROM projects WHERE id=?').get(projectId) as { profile_json: string } | undefined;
    try { return kindOf(r ? JSON.parse(r.profile_json) : {}); } catch { return 'novel' as const; }
  }

  // ----- units -----
  piece(sceneId: string) {
    const pid = this.projectOfScene(sceneId);
    if (this.row(pid, sceneId, 'piece')) return this.read(pid, sceneId, 'piece', cleanPiece);
    // A piece with no card yet starts from the publication's usual piece length, and a newspaper's pieces from the inverted pyramid.
    const m = this.list(pid, 'masthead') as { pieceWords: number; kit: string };
    return cleanPiece({ assignedWords: m.pieceWords, shape: m.kit === 'newspaper' ? 'pyramid' : '' });
  }
  setPiece(sceneId: string, patch: Partial<Piece>) {
    const pid = this.projectOfScene(sceneId);
    const before = this.piece(sceneId);
    // Thinking and answers merge field by field, so saving one never clears the rest.
    const merged: any = { ...before, ...patch, thinking: { ...before.thinking, ...(patch.thinking ?? {}) }, asked: { ...before.asked, ...(patch.asked ?? {}) }, craft: { ...before.craft, ...(patch.craft ?? {}) } };
    // Every stage she works in is remembered, so the card can show the process as she actually lived it.
    if (patch.stage && !before.stagesDone.includes(before.stage)) merged.stagesDone = [...before.stagesDone, before.stage];
    if (patch.stage && !merged.stagesDone.includes(patch.stage)) merged.stagesDone = [...(merged.stagesDone ?? before.stagesDone), patch.stage];
    if (!patch.kept) merged.kept = before.kept;
    const next = cleanPiece(merged);
    this.put(pid, sceneId, 'piece', next, 'The article card');
    // A piece still called by its default name ("Piece 3"), or by its old headline, takes the new headline as its name.
    const title = String(this.ms.scene(sceneId).title ?? '');
    if (next.headline.trim() && next.headline !== before.headline && (/^Piece \d+$/.test(title) || title === before.headline.trim())) this.ms.updateSceneMeta(sceneId, { title: next.headline.trim().slice(0, 300) });
    return next;
  }
  issue(chapterId: string) { return this.read(this.projectOfChapter(chapterId), chapterId, 'issue', cleanIssue); }
  setIssue(chapterId: string, patch: Partial<Issue>) {
    const pid = this.projectOfChapter(chapterId);
    const next = cleanIssue({ ...this.issue(chapterId), ...patch });
    this.put(pid, chapterId, 'issue', next, 'The issue card');
    return next;
  }
  chapter(chapterId: string) { return this.read(this.projectOfChapter(chapterId), chapterId, 'chapter', cleanChapter); }
  setChapter(chapterId: string, patch: Partial<ChapterCard>) {
    const pid = this.projectOfChapter(chapterId);
    const next = cleanChapter({ ...this.chapter(chapterId), ...patch });
    this.put(pid, chapterId, 'chapter', next, 'The chapter card');
    return next;
  }

  // ----- lists -----
  list(projectId: string, key: string) {
    const clean = LISTS[key]; if (!clean) throw new ValidationError('That is not a list this program keeps.');
    return this.read(projectId, null, key, clean);
  }
  setList(projectId: string, key: string, value: unknown) {
    const clean = LISTS[key]; if (!clean) throw new ValidationError('That is not a list this program keeps.');
    const v = clean(value); this.put(projectId, null, key, v, `The ${key} list`); return v;
  }

  // ----- the publication's views -----
  private outline(projectId: string) { return this.ms.outline(projectId) as unknown as { id: string; number: number; title: string; scenes: { id: string; title: string; word_count: number; status: string }[] }[]; }
  private pieces(projectId: string) {
    const m = new Map<string, Piece>();
    for (const r of this.store.db.prepare("SELECT unit_id, data_json FROM press WHERE project_id=? AND list_key='piece' AND deleted_at IS NULL").all(projectId) as Row[]) {
      try { m.set(r.unit_id as string, cleanPiece(JSON.parse(r.data_json as string))); } catch { /* skip */ }
    }
    return m;
  }
  private issues(projectId: string) {
    const m = new Map<string, Issue>();
    for (const r of this.store.db.prepare("SELECT unit_id, data_json FROM press WHERE project_id=? AND list_key='issue' AND deleted_at IS NULL").all(projectId) as Row[]) {
      try { m.set(r.unit_id as string, cleanIssue(JSON.parse(r.data_json as string))); } catch { /* skip */ }
    }
    return m;
  }

  /** The editorial calendar: every issue, by date (undated last), with its pieces in lineup order. */
  calendar(projectId: string, today = new Date().toISOString().slice(0, 10)) {
    const pcs = this.pieces(projectId), iss = this.issues(projectId);
    const rows = this.outline(projectId).map((c) => {
      const i = iss.get(c.id) ?? cleanIssue({});
      const pieces = c.scenes.map((sc) => {
        const p = pcs.get(sc.id) ?? cleanPiece({});
        const late = !!p.deadline && p.deadline < today && !['ready', 'published'].includes(p.status) && i.status !== 'sent';
        return { id: sc.id, title: p.headline || sc.title, department: p.department, status: p.status, statusName: PIECE_STATUS_NAMES[p.status], stage: p.stage, stageName: WRITING_STAGE_NAMES[p.stage] ?? '', deadline: p.deadline, words: sc.word_count, assignedWords: p.assignedWords, late };
      });
      return { id: c.id, number: c.number, title: c.title, ...i, statusName: ISSUE_STATUS_NAMES[i.status], pieces, words: pieces.reduce((n, p) => n + p.words, 0), late: pieces.some((p) => p.late) };
    });
    const dated = rows.filter((r) => r.date).sort((a, b2) => (a.date < b2.date ? -1 : a.date > b2.date ? 1 : a.number - b2.number));
    const m = this.list(projectId, 'masthead') as { issueWords: number; frequency: string };
    return { today, issues: [...dated, ...rows.filter((r) => !r.date)], departments: this.list(projectId, 'departments') as string[], issueWords: m.issueWords, frequency: m.frequency };
  }

  /** Already Covered: every piece in other issues, with what makes it findable; the closest to this piece first. */
  covered(projectId: string, sceneId?: string) {
    const pcs = this.pieces(projectId), iss = this.issues(projectId);
    const here = sceneId ? pcs.get(sceneId) ?? cleanPiece({}) : null;
    const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
    const mine = here ? new Set([...words(`${here.headline} ${here.angle}`), ...here.tags.map((t) => t.toLowerCase())]) : new Set<string>();
    const out: { id: string; issueId: string; issue: string; date: string; headline: string; angle: string; tags: string[]; department: string; shared: string[]; url: string }[] = [];
    for (const c of this.outline(projectId)) {
      for (const sc of c.scenes) {
        if (sc.id === sceneId) continue;
        const p = pcs.get(sc.id) ?? cleanPiece({});
        const theirs = new Set([...words(`${p.headline || sc.title} ${p.angle}`), ...p.tags.map((t) => t.toLowerCase())]);
        const shared = [...mine].filter((w) => theirs.has(w));
        out.push({ id: sc.id, issueId: c.id, issue: c.title, date: iss.get(c.id)?.date ?? '', headline: p.headline || sc.title, angle: p.angle, tags: p.tags, department: p.department, shared, url: p.publishedUrl });
      }
    }
    return here ? out.sort((a, b2) => b2.shared.length - a.shared.length) : out;
  }

  /** The fact-check list for one piece, or for every piece in an issue: what is still unconfirmed. */
  factCheck(target: { sceneId?: string; chapterId?: string }) {
    let scenes: { id: string; title: string }[] = [];
    if (target.sceneId) { const sc = this.ms.scene(target.sceneId); scenes = [{ id: sc.id as string, title: sc.title as string }]; }
    else if (target.chapterId) { const pid = this.projectOfChapter(target.chapterId); scenes = this.outline(pid).find((c) => c.id === target.chapterId)?.scenes ?? []; }
    const items: { sceneId: string; piece: string; kind: 'claim' | 'quote' | 'link' | 'source'; text: string; why: string; id?: string }[] = [];
    for (const sc of scenes) {
      const p = this.piece(sc.id); const name = p.headline || sc.title;
      for (const c of p.claims) if (!c.verified) items.push({ sceneId: sc.id, piece: name, kind: 'claim', id: c.id, text: c.text, why: c.source ? `Check it against ${c.source}.` : 'No source yet. Where does this come from?' });
      for (const q of p.quotes) if (!q.verified || !q.who.trim()) items.push({ sceneId: sc.id, piece: name, kind: 'quote', id: q.id, text: q.text, why: !q.who.trim() ? 'Who said it? A quote needs a name.' : `Confirm it with ${q.who}, word for word.` });
      for (const so of p.sources) if (!so.onRecord) items.push({ sceneId: sc.id, piece: name, kind: 'source', id: so.id, text: so.name, why: 'Off the record. Make sure nothing in the piece names them or quotes them.' });
      // The latest words, even ones still in the autosave journal and not yet a committed version.
      const draft = this.store.db.prepare('SELECT text FROM autosave_journal WHERE scene_id=?').get(sc.id) as { text: string } | undefined;
      const text = String(draft?.text ?? this.ms.scene(sc.id).text ?? '');
      const links = [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) ?? [])].map((l) => l.replace(/[.,;:!?]+$/, ''));
      for (const l of links) if (!p.checkedLinks.includes(l)) items.push({ sceneId: sc.id, piece: name, kind: 'link', text: l, why: 'Open it and make sure it goes where you say it does.' });
    }
    return { items, clear: items.length === 0 };
  }
  // ----- Where Was I? for a publication and a nonfiction book -----

  /** The day the next issue would come out, from the last dated issue and how often the publication comes out. */
  nextDate(projectId: string, today = new Date().toISOString().slice(0, 10)) {
    const m = this.list(projectId, 'masthead') as { frequency: string };
    const dates = [...this.issues(projectId).values()].map((i) => i.date).filter(Boolean).sort();
    const last = dates[dates.length - 1];
    if (!last || !m.frequency || m.frequency === 'occasional') return '';
    const d = new Date(`${last}T12:00:00Z`);
    if (m.frequency === 'daily') d.setUTCDate(d.getUTCDate() + 1);
    else if (m.frequency === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
    else if (m.frequency === 'biweekly') d.setUTCDate(d.getUTCDate() + 14);
    else if (m.frequency === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1);
    else if (m.frequency === 'quarterly') d.setUTCMonth(d.getUTCMonth() + 3);
    const next = d.toISOString().slice(0, 10);
    return next < today ? today : next;
  }

  /** Keep this piece exactly as it stands now, word for word, under a name. Nothing on the page changes. */
  keepVersion(sceneId: string, name?: string) {
    const p = this.piece(sceneId);
    const sc = this.ms.scene(sceneId) as Row;
    // The latest words, even ones still in the autosave journal and not yet a committed version.
    const draft = this.store.db.prepare('SELECT text FROM autosave_journal WHERE scene_id=?').get(sceneId) as { text: string } | undefined;
    const text = String(draft?.text ?? sc.text ?? '');
    const v = { id: ID(), name: (name ?? '').trim().slice(0, 120) || `Version ${p.kept.length + 1}`, at: new Date().toISOString(), words: text.trim() ? text.trim().split(/\s+/).length : 0, text };
    return this.setPiece(sceneId, { kept: [...p.kept, v] } as Partial<Piece>);
  }

  /** A new issue at the end, dated for when the next one would go out. */
  newIssue(projectId: string) {
    const nd = this.nextDate(projectId);
    const ch = this.ms.addChapter(projectId) as Row;
    if (nd) this.setIssue(ch.id as string, { date: nd });
    return { id: ch.id as string, title: ch.title as string, date: nd };
  }

  /** The publication's desk: the next issue to go out, with its lineup and what it still needs; the ones after it;
   *  every piece running late; and what has gone out so far. */
  issueDesk(projectId: string, today = new Date().toISOString().slice(0, 10)) {
    const cal = this.calendar(projectId, today);
    const open = cal.issues.filter((i) => i.status !== 'sent');
    const next = open[0] ?? null;
    const m = this.list(projectId, 'masthead') as { promise: string; audience: string; frequency: string; issueWords: number; kit: string };
    const checks = next ? this.factCheck({ chapterId: next.id }).items.length : 0;
    return {
      today,
      next: next ? { ...next, toCheck: checks } : null,
      after: open.slice(1, 4).map((i) => ({ id: i.id, title: i.title, date: i.date, statusName: i.statusName, pieces: i.pieces.length })),
      late: open.flatMap((i) => i.pieces.filter((p) => p.late).map((p) => ({ ...p, issue: i.title, issueId: i.id }))),
      sent: cal.issues.filter((i) => i.status === 'sent').length,
      published: cal.issues.reduce((n, i) => n + i.pieces.filter((p) => p.status === 'published' || i.status === 'sent').length, 0),
      issueWords: m.issueWords, frequency: m.frequency, hasPromise: !!(m.promise.trim() || m.audience.trim()), setUp: !!(m.kit || m.frequency), delivery: (m as unknown as { delivery: string[] }).delivery,
      nextDate: this.nextDate(projectId, today),
    };
  }

  /** The next thing to write in a publication: the late piece first, then the next issue's first piece not yet drafted. */
  nextPiece(projectId: string, today = new Date().toISOString().slice(0, 10)) {
    const d = this.issueDesk(projectId, today);
    const words = (p: { words: number; assignedWords: number }) => `${p.words.toLocaleString('en-US')}${p.assignedWords ? ` of ${p.assignedWords.toLocaleString('en-US')}` : ''} words`;
    const late = d.late[0];
    if (late) return { text: `Write "${late.title}" for ${late.issue}`, sceneId: late.id, detail: `Past its deadline, ${words(late)}`, source: 'derived' as const };
    if (!d.next) return { text: d.sent ? 'Plan the next issue' : 'Plan your first issue', sceneId: null, detail: d.nextDate ? `The next one would go out ${new Date(`${d.nextDate}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}` : undefined, source: 'derived' as const };
    const todo = d.next.pieces.find((p) => !['drafted', 'edited', 'fact_checked', 'ready', 'published'].includes(p.status)) ?? d.next.pieces.find((p) => !['ready', 'published'].includes(p.status));
    if (todo) return { text: `Write "${todo.title}" for ${d.next.title}`, sceneId: todo.id, detail: `${todo.statusName}${todo.deadline ? `, due ${new Date(`${todo.deadline}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}` : ''}, ${words(todo)}`, source: 'derived' as const };
    if (!d.next.pieces.length) return { text: `Write the first piece for ${d.next.title}`, sceneId: null, detail: 'Its lineup is empty.', source: 'derived' as const };
    return { text: `${d.next.title} is ready. Send it out, then mark it Sent.`, sceneId: null, source: 'derived' as const };
  }

  /** The nonfiction book's desk: its plan, each chapter's card at a glance, and what The Back of the Book still needs. */
  bookDesk(projectId: string) {
    const cards = new Map<string, ChapterCard>();
    for (const r of this.store.db.prepare("SELECT unit_id, data_json FROM press WHERE project_id=? AND list_key='chapter' AND deleted_at IS NULL").all(projectId) as Row[]) {
      try { cards.set(r.unit_id as string, cleanChapter(JSON.parse(r.data_json as string))); } catch { /* skip */ }
    }
    const chapters = this.outline(projectId).map((c) => {
      const k = cards.get(c.id) ?? cleanChapter({});
      return { id: c.id, number: c.number, title: c.title, promise: k.promise, takeaway: k.takeaway, questions: k.questions.length, notes: k.notes.length, words: c.scenes.reduce((n, s2) => n + s2.word_count, 0), firstSceneId: c.scenes[0]?.id ?? null };
    });
    const perms = this.list(projectId, 'permissions') as { status: string }[];
    const people = this.list(projectId, 'realPeople') as { consent: string }[];
    return {
      plan: this.list(projectId, 'bookPlan') as { kit: string; reader: string; takeaway: string; why: string; leaveOut: string },
      chapters,
      withPromise: chapters.filter((c) => c.promise.trim()).length,
      withTakeaway: chapters.filter((c) => c.takeaway.trim()).length,
      back: {
        sources: (this.list(projectId, 'bibliography') as unknown[]).length,
        notes: chapters.reduce((n, c) => n + c.notes, 0),
        permissionsOpen: perms.filter((p) => p.status === 'needed' || p.status === 'requested').length,
        peopleOpen: people.filter((p) => p.consent === 'not_asked' || p.consent === 'asked').length,
        indexTerms: (this.list(projectId, 'indexTerms') as unknown[]).length,
      },
    };
  }

  /** The first questions on a blank publication or nonfiction book, kept in its own lists and cards.
   *  A publication: who it is for, its promise, and what leads the first issue. A book: who it is for, what they take away,
   *  why you, and what the first chapter promises. Every answer is optional. */
  plantSeed(projectId: string, a: Record<string, string | undefined>) {
    const t = (k: string) => (a[k] ?? '').trim().slice(0, 2000);
    if (this.kind(projectId) === 'publication') {
      const m = this.list(projectId, 'masthead') as Record<string, unknown>;
      if (t('audience') || t('promise')) this.setList(projectId, 'masthead', { ...m, audience: t('audience') || m.audience, promise: t('promise') || m.promise });
      const lead = t('lead').slice(0, 300);
      if (lead) {
        const open = this.calendar(projectId).issues.filter((i) => i.status !== 'sent');
        const issueId = open[0]?.id ?? (this.ms.addChapter(projectId) as Row).id as string;
        if (!open[0]) { const nd = this.nextDate(projectId); if (nd) this.setIssue(issueId, { date: nd }); }
        // The blank first page a new publication starts with becomes the lead piece, rather than sitting empty beside it.
        const blank = open[0]?.pieces.find((p) => p.words === 0 && !this.row(projectId, p.id, 'piece'));
        const sceneId = blank ? blank.id : (this.ms.addScene(issueId, { title: lead }) as Row).id as string;
        if (blank) this.ms.updateSceneMeta(sceneId, { title: lead });
        this.setPiece(sceneId, { headline: lead, status: 'idea' });
        return { sceneId, issueId };
      }
      return { sceneId: null, issueId: null };
    }
    const plan = this.list(projectId, 'bookPlan') as Record<string, unknown>;
    if (t('reader') || t('takeaway') || t('why')) this.setList(projectId, 'bookPlan', { ...plan, reader: t('reader') || plan.reader, takeaway: t('takeaway') || plan.takeaway, why: t('why') || plan.why });
    const first = this.outline(projectId)[0];
    if (t('chapter') || t('chapterPromise')) {
      const chId = first?.id ?? (this.ms.addChapter(projectId) as Row).id as string;
      const name = t('chapter').slice(0, 200);
      if (name && (!first || /^Chapter \d+$/.test(first.title))) this.ms.renameChapter(chId, name);
      if (t('chapterPromise')) this.setChapter(chId, { promise: t('chapterPromise') });
      return { chapterId: chId };
    }
    return { chapterId: first?.id ?? null };
  }
}
