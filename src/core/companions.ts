import { randomUUID } from 'node:crypto';
import { Store, Row, ValidationError, NotFoundError } from './store.js';
import { Brain } from './brain.js';

// Companion novels: two or more books on her shelf that tell one story from different sides. Each shared event
// lives once, and each book says whether it tells it, hides it, or was not there, and where.

export type Telling = { mode: 'tells' | 'hides' | 'absent' | ''; where: string };
export const MODES: Record<Exclude<Telling['mode'], ''>, string> = { tells: 'Tells It', hides: 'Hides It', absent: 'Not There' };

export class Companions {
  constructor(private store: Store, private brain: Brain) {}

  private group(projectId: string) { return this.brain.settings(projectId).companionGroup; }

  /** This book's companions and the events they share. */
  get(projectId: string) {
    const g = this.group(projectId);
    const shelf = (this.store.db.prepare('SELECT id, title, profile_json FROM projects WHERE deleted_at IS NULL ORDER BY title').all() as Row[])
      .map((p) => ({ id: p.id as string, title: p.title as string, group: (() => { try { return JSON.parse(String(p.profile_json ?? '{}')).settings?.companionGroup ?? null; } catch { return null; } })() as string | null }));
    const books = g ? shelf.filter((b) => b.group === g) : shelf.filter((b) => b.id === projectId);
    const events = g ? (this.store.db.prepare('SELECT id, title, when_text, tellings_json, sort_key FROM shared_events WHERE group_id=? AND deleted_at IS NULL ORDER BY sort_key, created_at').all(g) as Row[]).map((e) => ({
      id: e.id as string, title: e.title as string, when: e.when_text as string, tellings: JSON.parse(String(e.tellings_json || '{}')) as Record<string, Telling>,
    })) : [];
    return { books: books.map(({ id, title }) => ({ id, title })), others: shelf.filter((b) => b.id !== projectId && (!g || b.group !== g)).map(({ id, title }) => ({ id, title })), events };
  }

  /** Join another book on the shelf as a companion. If either already has companions, the other joins them. */
  join(projectId: string, otherId: string) {
    if (projectId === otherId) throw new ValidationError('A book cannot be its own companion.');
    this.brain.project(otherId);
    const g = this.group(projectId) ?? this.group(otherId) ?? randomUUID();
    this.brain.updateSettings(projectId, { companionGroup: g });
    this.brain.updateSettings(otherId, { companionGroup: g });
    return this.get(projectId);
  }

  /** This book leaves its companions. The shared events stay with the books still joined. */
  leave(projectId: string) {
    this.brain.updateSettings(projectId, { companionGroup: null });
    return this.get(projectId);
  }

  addEvent(projectId: string, e: { title: string; when?: string }) {
    const g = this.group(projectId);
    if (!g) throw new ValidationError('Join a companion book first.');
    const title = e.title.trim();
    if (!title) throw new ValidationError('An event needs a name.');
    const last = (this.store.db.prepare('SELECT MAX(sort_key) AS m FROM shared_events WHERE group_id=?').get(g) as { m: number | null }).m ?? 0;
    this.store.batch({ projectId, actor: 'author', reason: `Shared event: ${title.slice(0, 60)}` }, (w) => w.insert('shared_events', { group_id: g, title: title.slice(0, 200), when_text: (e.when ?? '').trim().slice(0, 120), tellings_json: '{}', sort_key: last + 1 }));
    return this.get(projectId);
  }

  updateEvent(projectId: string, id: string, patch: { title?: string; when?: string; telling?: Telling }) {
    const cur = this.store.get('shared_events', id);
    if (!cur || cur.deleted_at || cur.group_id !== this.group(projectId)) throw new NotFoundError('shared event');
    const set: Record<string, unknown> = {};
    if (patch.title !== undefined && patch.title.trim()) set.title = patch.title.trim().slice(0, 200);
    if (patch.when !== undefined) set.when_text = patch.when.trim().slice(0, 120);
    if (patch.telling) {
      const t = JSON.parse(String(cur.tellings_json || '{}')) as Record<string, Telling>;
      t[projectId] = { mode: patch.telling.mode, where: patch.telling.where.trim().slice(0, 600) };
      set.tellings_json = JSON.stringify(t);
    }
    this.store.batch({ projectId, actor: 'author', reason: 'Shared event changed' }, (w) => w.update('shared_events', id, set));
    return this.get(projectId);
  }

  removeEvent(projectId: string, id: string) {
    const cur = this.store.get('shared_events', id);
    if (!cur || cur.group_id !== this.group(projectId)) throw new NotFoundError('shared event');
    this.store.batch({ projectId, actor: 'author', reason: 'Shared event removed' }, (w) => w.remove('shared_events', id));
    return this.get(projectId);
  }
}
