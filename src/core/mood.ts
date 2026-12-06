import { Store, ValidationError, NotFoundError } from './store.js';
// The Mood Board: pictures and links for places, faces and atmosphere. A picture is kept inside the novel
// (made small enough first by the window), so it travels with the book and its backups. Each item can be tied
// to one record, and then shows on that record's page.

export interface MoodItem { id: string; kind: 'picture' | 'link'; title: string; url: string; data: string; element_id: string | null; created_at: string }
const MAX_PICTURE = 4 * 1024 * 1024;

export class Mood {
  constructor(private store: Store) {}

  list(projectId: string, elementId?: string) {
    return this.store.db.prepare(`SELECT id, kind, title, url, data, element_id, created_at FROM mood_items WHERE project_id=? AND deleted_at IS NULL ${elementId ? 'AND element_id=?' : ''} ORDER BY created_at, id`)
      .all(...(elementId ? [projectId, elementId] : [projectId])) as MoodItem[];
  }

  add(projectId: string, m: { kind: 'picture' | 'link'; title?: string; url?: string; data?: string; elementId?: string | null }) {
    const title = (m.title ?? '').trim().slice(0, 200);
    if (m.kind === 'link') {
      const url = (m.url ?? '').trim();
      if (!/^https?:\/\/\S+$/i.test(url)) throw new ValidationError('A link starts with http:// or https://.');
      return this.store.batch({ projectId, actor: 'author', reason: 'Mood Board: a link' }, (w) => w.insert('mood_items', { project_id: projectId, kind: 'link', title: title || url, url: url.slice(0, 2000), data: '', element_id: this.element(projectId, m.elementId) }));
    }
    const data = m.data ?? '';
    if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new ValidationError('That file is not a picture this program can keep. Try a JPEG or PNG.');
    if (data.length > MAX_PICTURE) throw new ValidationError('That picture is too large to keep. Try a smaller one.');
    return this.store.batch({ projectId, actor: 'author', reason: 'Mood Board: a picture' }, (w) => w.insert('mood_items', { project_id: projectId, kind: 'picture', title, url: '', data, element_id: this.element(projectId, m.elementId) }));
  }

  update(id: string, patch: { title?: string; elementId?: string | null }) {
    const cur = this.store.get('mood_items', id);
    if (!cur || cur.deleted_at) throw new NotFoundError('mood board item');
    const set: Record<string, unknown> = {};
    if (patch.title !== undefined) set.title = patch.title.trim().slice(0, 200);
    if (patch.elementId !== undefined) set.element_id = this.element(cur.project_id as string, patch.elementId);
    return this.store.batch({ projectId: cur.project_id as string, actor: 'author', reason: 'Mood Board' }, (w) => w.update('mood_items', id, set));
  }

  remove(id: string) {
    const cur = this.store.get('mood_items', id);
    this.store.batch({ projectId: (cur?.project_id as string) ?? null, actor: 'author', reason: 'Mood Board: taken off' }, (w) => w.remove('mood_items', id));
  }

  private element(projectId: string, id: string | null | undefined) {
    if (!id) return null;
    const e = this.store.get('elements', id);
    if (!e || e.project_id !== projectId || e.deleted_at) throw new ValidationError('That record is not in this novel.');
    return id;
  }
}
