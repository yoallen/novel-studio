// The Authorship Record: how a book was written, read from the program's own saved versions of each scene.
// Words she typed, words she pasted or brought in (marked as such, and hers to claim), the days she wrote,
// how each scene grew version by version, and what the Sounding Board did. Her words themselves never
// leave it: the record and its report hold counts, dates and titles only.

import { Store, ValidationError, NotFoundError } from './store.js';
import { Brain } from './brain.js';
import { dayIn } from './progress.js';

export type PieceKind = 'paste' | 'import' | 'made';
export interface Piece { id: string; kind: PieceKind; at: string; day: string; sceneId: string; sceneTitle: string; words: number; from: string | null; mine: boolean; note: string }
export interface AuthorshipRecord {
  title: string; author: string; byline: string;
  typed: number; claimed: number; brought: number; yours: number;
  days: number; firstDay: string | null; lastDay: string | null;
  daily: { day: string; words: number }[];
  pieces: Piece[];
  editors: { at: string; day: string; sceneTitle: string; from: string }[];
  scenes: { id: string; title: string; versions: number; first: string; last: string; words: number; deleted: boolean }[];
  board: { conversations: number; asked: number; answered: number };
}
interface Stored { mine?: string[]; notes?: Record<string, string> }

export class Authorship {
  constructor(private store: Store, private brain: Brain) {}

  private stored(projectId: string): Stored {
    const p = this.brain.project(projectId);
    return ((p.profile as Record<string, unknown>).authorship as Stored | undefined) ?? {};
  }

  record(projectId: string, tz?: string): AuthorshipRecord {
    const p = this.brain.project(projectId);
    const st = this.stored(projectId);
    const mine = new Set(st.mine ?? []), notes = st.notes ?? {};
    const rows = this.store.db.prepare(
      `SELECT r.id, r.scene_id, r.word_count, r.reason, r.created_at, s.title, s.word_count AS now_words, s.deleted_at FROM scene_revisions r JOIN scenes s ON s.id = r.scene_id
       WHERE s.project_id = ? ORDER BY r.scene_id, r.created_at, r.version`,
    ).all(projectId) as { id: string; scene_id: string; word_count: number; reason: string; created_at: string; title: string; now_words: number; deleted_at: string | null }[];
    const daily = new Map<string, number>();
    const pieces: Piece[] = [];
    const editors: AuthorshipRecord['editors'] = [];
    const scenes = new Map<string, AuthorshipRecord['scenes'][number]>();
    let typed = 0, scene = '', prev = 0;
    const addDay = (day: string, n: number) => daily.set(day, (daily.get(day) ?? 0) + n);
    for (const r of rows) {
      if (r.scene_id !== scene) { scene = r.scene_id; prev = 0; }
      const change = r.word_count - prev;
      const day = dayIn(tz, new Date(r.created_at));
      const sc = scenes.get(r.scene_id) ?? { id: r.scene_id, title: r.title, versions: 0, first: r.created_at, last: r.created_at, words: r.now_words, deleted: !!r.deleted_at };
      sc.versions++; sc.last = r.created_at; scenes.set(r.scene_id, sc);
      const pasted = /^save, pasted (\d+) words$/.exec(r.reason);
      const piece = (kind: PieceKind, words: number, from: string | null) => {
        if (words <= 0) return;
        pieces.push({ id: r.id, kind, at: r.created_at, day, sceneId: r.scene_id, sceneTitle: r.title, words, from, mine: mine.has(r.id), note: notes[r.id] ?? '' });
        if (mine.has(r.id)) addDay(day, words);
      };
      if (r.reason === 'save') { typed += change; addDay(day, change); }
      else if (pasted) { const n = Number(pasted[1]); typed += change - n; addDay(day, change - n); piece('paste', n, null); }
      else if (r.reason.startsWith('import: ')) piece('import', change, r.reason.slice(8));
      else if (r.reason === 'create') piece('made', change, null);
      else if (r.reason.startsWith("Editor's changes from ")) editors.push({ at: r.created_at, day, sceneTitle: r.title, from: r.reason.slice(22).replace(/^"|"$/g, '') });
      prev = r.word_count;
    }
    const claimed = pieces.filter((x) => x.mine).reduce((a, x) => a + x.words, 0);
    const brought = pieces.filter((x) => !x.mine).reduce((a, x) => a + x.words, 0);
    const days = [...daily.entries()].filter(([, n]) => n > 0).map(([d]) => d).sort();
    const conv = this.store.db.prepare(
      `SELECT COUNT(DISTINCT c.id) AS conversations, SUM(CASE WHEN t.speaker_kind='author' THEN 1 ELSE 0 END) AS asked, SUM(CASE WHEN t.speaker_kind='assistant' THEN 1 ELSE 0 END) AS answered
       FROM conversations c LEFT JOIN turns t ON t.conversation_id = c.id WHERE c.project_id = ? AND c.source_id IS NULL AND c.deleted_at IS NULL`,
    ).get(projectId) as { conversations: number; asked: number | null; answered: number | null } | undefined;
    const settings = this.brain.settings(projectId) as { authorName?: string; byline?: string };
    return {
      title: String(p.title), author: settings.authorName || '', byline: settings.byline && settings.byline !== settings.authorName ? settings.byline : '',
      typed: Math.max(0, typed), claimed, brought, yours: Math.max(0, typed) + claimed,
      days: days.length, firstDay: days[0] ?? null, lastDay: days[days.length - 1] ?? null,
      daily: [...daily.entries()].filter(([, n]) => n !== 0).sort(([a], [b]) => a.localeCompare(b)).map(([day, words]) => ({ day, words })),
      pieces: pieces.sort((a, b) => a.at.localeCompare(b.at)),
      editors,
      scenes: [...scenes.values()].sort((a, b) => a.first.localeCompare(b.first)),
      board: { conversations: conv?.conversations ?? 0, asked: conv?.asked ?? 0, answered: conv?.answered ?? 0 },
    };
  }

  /** Mark a pasted or brought-in piece as hers (it then counts as her writing, on the day it came in), or add where it came from. */
  mark(projectId: string, revisionId: string, change: { mine?: boolean; note?: string }) {
    const r = this.store.db.prepare('SELECT r.reason FROM scene_revisions r JOIN scenes s ON s.id = r.scene_id WHERE r.id = ? AND s.project_id = ?').get(revisionId, projectId) as { reason: string } | undefined;
    if (!r) throw new NotFoundError('piece');
    if (!/^save, pasted \d+ words$/.test(r.reason) && r.reason !== 'create' && !r.reason.startsWith('import: ')) throw new ValidationError('Only pasted or brought-in words can be marked.');
    const p = this.brain.project(projectId);
    const st = this.stored(projectId);
    const mine = new Set(st.mine ?? []); const notes = { ...(st.notes ?? {}) };
    if (change.mine === true) mine.add(revisionId); else if (change.mine === false) mine.delete(revisionId);
    if (change.note !== undefined) { if (change.note.trim()) notes[revisionId] = change.note.trim(); else delete notes[revisionId]; }
    const said = change.mine === true ? 'Marked pasted words as yours' : change.mine === false ? 'Unmarked pasted words' : 'Noted where pasted words came from';
    this.brain.updateProject(projectId, { profile: { ...p.profile, authorship: { mine: [...mine], notes } } }, undefined, undefined, `Authorship Record: ${said}`);
    return { mine: mine.has(revisionId), note: notes[revisionId] ?? '' };
  }
}
