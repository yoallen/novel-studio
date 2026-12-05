import { Store, ValidationError } from './store.js';
// The Scratch Pad: a page to think on beside the manuscript. Long, messy and unsorted; dated so it
// doubles as a writing journal; never manuscript words, never given a status, never counted.
// The end-of-session check-in (How Did Today Feel?) is kept here too, as its own kind of entry.



export type PadKind = 'note' | 'checkin';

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

  remove(id: string) {
    const cur = this.store.get('pad_entries', id);
    this.store.batch({ projectId: (cur?.project_id as string) ?? null, actor: 'author', reason: 'Scratch Pad entry deleted' }, (w) => w.remove('pad_entries', id));
  }
}
