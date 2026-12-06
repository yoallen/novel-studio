import { Store, ValidationError } from './store.js';
// The Scratch Pad: a page to think on beside the manuscript. Long, messy and unsorted; dated so it
// doubles as a writing journal; never manuscript words, never given a status, never counted.
// The end-of-session check-in (How Did Today Feel?) is kept here too, as its own kind of entry.



export type PadKind = 'note' | 'checkin';
export interface PadMark { id: string; entry_id: string | null; kind: 'task' | 'label'; text: string; label: string; due: string | null; done_at: string | null; created_at: string }

export class Pad {
  constructor(private store: Store) {}

  list(projectId: string) {
    return this.store.db.prepare(
      `SELECT id, body, kind, created_at, updated_at, version FROM pad_entries WHERE project_id = ? AND deleted_at IS NULL ORDER BY created_at DESC, id DESC`,
    ).all(projectId) as { id: string; body: string; kind: PadKind; created_at: string; updated_at: string; version: number }[];
  }

  add(projectId: string, body = '', kind: PadKind = 'note') {
    if (body.length > 200_000) throw new ValidationError('That entry is too long for one page of the pad.');
    return this.store.batch({ projectId, actor: 'author', reason: kind === 'checkin' ? 'How did today feel?' : 'New Scratch Pad entry' },
      (w) => w.insert('pad_entries', { project_id: projectId, body, kind }));
  }

  write(id: string, body: string) {
    if (body.length > 200_000) throw new ValidationError('That entry is too long for one page of the pad.');
    const cur = this.store.get('pad_entries', id);
    return this.store.batch({ projectId: (cur?.project_id as string) ?? null, actor: 'author', reason: 'Scratch Pad' }, (w) => w.update('pad_entries', id, { body }));
  }

  // ----- marks: words from an entry made into a task, or given a label -----
  marks(projectId: string) {
    return this.store.db.prepare(
      `SELECT id, entry_id, kind, text, label, due, done_at, created_at FROM pad_marks WHERE project_id = ? AND deleted_at IS NULL ORDER BY created_at, id`,
    ).all(projectId) as PadMark[];
  }

  /** Words she chose, made into a task (with a due date, or none) or given a label (a beat, or her own words). */
  mark(projectId: string, m: { entryId?: string | null; kind: 'task' | 'label'; text: string; label?: string; due?: string | null }) {
    const text = m.text.trim();
    if (!text) throw new ValidationError('Choose some words first.');
    if (text.length > 2000) throw new ValidationError('That is a lot of words for one task or label. Choose a sentence or two.');
    const label = (m.label ?? '').trim();
    if (m.kind === 'label' && !label) throw new ValidationError('A label needs a name: a beat, or your own words.');
    if (m.due && !/^\d{4}-\d{2}-\d{2}$/.test(m.due)) throw new ValidationError('A due date looks like 2026-12-10.');
    if (m.entryId) { const e = this.store.get('pad_entries', m.entryId); if (!e || e.project_id !== projectId) throw new ValidationError('That entry is not on this pad.'); }
    return this.store.batch({ projectId, actor: 'author', reason: m.kind === 'task' ? 'Made it a task' : `Labeled "${label}"` },
      (w) => w.insert('pad_marks', { project_id: projectId, entry_id: m.entryId ?? null, kind: m.kind, text, label: m.kind === 'label' ? label.slice(0, 120) : '', due: m.kind === 'task' ? m.due ?? null : null }));
  }

  /** Tick a task done (or not), change its due date, or its words. */
  updateMark(id: string, patch: { done?: boolean; due?: string | null; text?: string }) {
    const cur = this.store.get('pad_marks', id);
    if (!cur || cur.deleted_at) throw new ValidationError('That task or label is gone.');
    if (patch.due && !/^\d{4}-\d{2}-\d{2}$/.test(patch.due)) throw new ValidationError('A due date looks like 2026-12-10.');
    const set: Record<string, unknown> = {};
    if (patch.done !== undefined) set.done_at = patch.done ? new Date().toISOString() : null;
    if (patch.due !== undefined) set.due = patch.due;
    if (patch.text !== undefined && patch.text.trim()) set.text = patch.text.trim().slice(0, 2000);
    return this.store.batch({ projectId: cur.project_id as string, actor: 'author', reason: patch.done ? 'Task done' : 'Task changed' }, (w) => w.update('pad_marks', id, set));
  }

  removeMark(id: string) {
    const cur = this.store.get('pad_marks', id);
    this.store.batch({ projectId: (cur?.project_id as string) ?? null, actor: 'author', reason: 'Took off a task or label' }, (w) => w.remove('pad_marks', id));
  }

  /** Tasks not done whose day has come: due today or earlier. */
  dueBy(projectId: string, day: string) {
    return this.marks(projectId).filter((m) => m.kind === 'task' && !m.done_at && m.due && m.due <= day);
  }

  remove(id: string) {
    const cur = this.store.get('pad_entries', id);
    this.store.batch({ projectId: (cur?.project_id as string) ?? null, actor: 'author', reason: 'Scratch Pad entry deleted' }, (w) => w.remove('pad_entries', id));
  }
}
