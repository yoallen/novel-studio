import { randomUUID } from 'node:crypto';
import { Store, Row, ValidationError, NotFoundError } from './store.js';
import { Brain } from './brain.js';

// Companion novels: two or more books on her shelf that tell one story from different sides. Each shared event
// lives once, and each book says whether it tells it, hides it, or was not there, and where.

export type Telling = { mode: 'tells' | 'hides' | 'absent' | ''; where: string; toldWhen?: string; who?: string };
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
      const toldWhen = (patch.telling.toldWhen ?? t[projectId]?.toldWhen ?? '').trim().slice(0, 120);
      const who = (patch.telling.who ?? t[projectId]?.who ?? '').trim().slice(0, 400);
      t[projectId] = { mode: patch.telling.mode, where: patch.telling.where.trim().slice(0, 600), ...(toldWhen ? { toldWhen } : {}), ...(who ? { who } : {}) };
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

/**
 * Plot Holes across companion novels: where two books that both tell (or hide) a shared event disagree on a fact
 * each one recorded. Only facts she wrote down are compared, word for word after tidying, so the rule is one she
 * can check: when it happens, and who is there. Questions, never errors: a narrator may lie on purpose.
 */
export function companionQuestions(store: Store, brain: Brain, projectId: string) {
  const g = brain.settings(projectId).companionGroup;
  if (!g) return [];
  const titles = new Map((store.db.prepare('SELECT id, title FROM projects WHERE deleted_at IS NULL').all() as Row[]).map((p) => [p.id as string, p.title as string]));
  const groupOf = (id: string) => { try { return brain.settings(id).companionGroup; } catch { return null; } };
  const events = store.db.prepare('SELECT id, title, tellings_json FROM shared_events WHERE group_id=? AND deleted_at IS NULL ORDER BY sort_key, created_at').all(g) as Row[];
  const tidy = (x: string) => x.toLowerCase().replace(/[.,;]+$/g, '').replace(/\s+/g, ' ').trim();
  const names = (x: string) => new Set(x.split(/,|\band\b|;/i).map((n) => n.trim()).filter(Boolean).map((n) => n.toLowerCase()));
  const out: { key: string; kind: string; question: string; why: string }[] = [];
  for (const e of events) {
    const t = JSON.parse(String(e.tellings_json || '{}')) as Record<string, Telling>;
    const mine = t[projectId];
    if (!mine || (mine.mode !== 'tells' && mine.mode !== 'hides')) continue;
    for (const [other, o] of Object.entries(t)) {
      if (other === projectId || !titles.has(other) || groupOf(other) !== g || (o.mode !== 'tells' && o.mode !== 'hides')) continue;
      const book = titles.get(other)!;
      if (mine.toldWhen && o.toldWhen && tidy(mine.toldWhen) !== tidy(o.toldWhen)) {
        out.push({ key: `companion:${e.id}:${other}:when:${tidy(mine.toldWhen)}|${tidy(o.toldWhen)}`, kind: 'The Two Books Disagree on When',
          question: `"${e.title}" happens ${mine.toldWhen} in this book, and ${o.toldWhen} in ${book}. Is one narrator wrong, or lying?`,
          why: 'Companion readers read both books. A different time in each telling reads as a mistake unless the story means it.' });
      }
      if (mine.who && o.who) {
        const a = names(mine.who), b = names(o.who);
        const onlyHere = [...a].filter((n) => !b.has(n)), onlyThere = [...b].filter((n) => !a.has(n));
        if (onlyHere.length || onlyThere.length) {
          const say = (xs: string[]) => xs.map((n) => mine.who!.split(/,|\band\b|;/i).map((x) => x.trim()).find((x) => x.toLowerCase() === n) ?? o.who!.split(/,|\band\b|;/i).map((x) => x.trim()).find((x) => x.toLowerCase() === n) ?? n).join(', ');
          out.push({ key: `companion:${e.id}:${other}:who:${[...a].sort().join('+')}|${[...b].sort().join('+')}`, kind: 'Who Was There?',
            question: `At "${e.title}", ${onlyHere.length ? `this book has ${say(onlyHere)} there and ${book} does not` : ''}${onlyHere.length && onlyThere.length ? '; ' : ''}${onlyThere.length ? `${book} has ${say(onlyThere)} there and this book does not` : ''}. Who was really there?`,
            why: 'Each narrator may leave someone out on purpose. If it is not on purpose, one book has the scene wrong.' });
        }
      }
    }
  }
  return out;
}
