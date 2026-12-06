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
export const PERMISSION_STATUSES = ['needed', 'requested', 'granted', 'not_needed', 'denied'] as const;
export const CONSENT_STATUSES = ['not_asked', 'asked', 'yes', 'no', 'not_needed'] as const;

export interface Piece {
  headline: string; dek: string; angle: string; lede: string; nutGraf: string; kicker: string;
  shape: string; department: string; status: string; deadline: string; assignedWords: number; byline: string; tags: string[];
  sources: { id: string; name: string; role: string; how: string; onRecord: boolean }[];
  quotes: { id: string; text: string; who: string; when: string; verified: boolean }[];
  claims: { id: string; text: string; source: string; verified: boolean }[];
  checkedLinks: string[];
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
  piece(sceneId: string) { return this.read(this.projectOfScene(sceneId), sceneId, 'piece', cleanPiece); }
  setPiece(sceneId: string, patch: Partial<Piece>) {
    const pid = this.projectOfScene(sceneId);
    const before = this.piece(sceneId);
    const next = cleanPiece({ ...before, ...patch });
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
        return { id: sc.id, title: p.headline || sc.title, department: p.department, status: p.status, statusName: PIECE_STATUS_NAMES[p.status], deadline: p.deadline, words: sc.word_count, assignedWords: p.assignedWords, late };
      });
      return { id: c.id, number: c.number, title: c.title, ...i, statusName: ISSUE_STATUS_NAMES[i.status], pieces, words: pieces.reduce((n, p) => n + p.words, 0), late: pieces.some((p) => p.late) };
    });
    const dated = rows.filter((r) => r.date).sort((a, b2) => (a.date < b2.date ? -1 : a.date > b2.date ? 1 : a.number - b2.number));
    return { today, issues: [...dated, ...rows.filter((r) => !r.date)], departments: this.list(projectId, 'departments') as string[] };
  }

  /** Already Covered: every piece in other issues, with what makes it findable; the closest to this piece first. */
  covered(projectId: string, sceneId?: string) {
    const pcs = this.pieces(projectId), iss = this.issues(projectId);
    const here = sceneId ? pcs.get(sceneId) ?? cleanPiece({}) : null;
    const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
    const mine = here ? new Set([...words(`${here.headline} ${here.angle}`), ...here.tags.map((t) => t.toLowerCase())]) : new Set<string>();
    const out: { id: string; issueId: string; issue: string; date: string; headline: string; angle: string; tags: string[]; department: string; shared: string[] }[] = [];
    for (const c of this.outline(projectId)) {
      for (const sc of c.scenes) {
        if (sc.id === sceneId) continue;
        const p = pcs.get(sc.id) ?? cleanPiece({});
        const theirs = new Set([...words(`${p.headline || sc.title} ${p.angle}`), ...p.tags.map((t) => t.toLowerCase())]);
        const shared = [...mine].filter((w) => theirs.has(w));
        out.push({ id: sc.id, issueId: c.id, issue: c.title, date: iss.get(c.id)?.date ?? '', headline: p.headline || sc.title, angle: p.angle, tags: p.tags, department: p.department, shared });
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
}
