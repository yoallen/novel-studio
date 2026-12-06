// The Beta Reader Inbox: a beta reader's Word comments come back and land on the scene they are about, so
// revision can show where readers got lost, laughed or stopped. Notes are hers to keep or clear; nothing in
// them ever changes a word of the manuscript.

import { Store, Row, ValidationError } from './store.js';
import { Manuscript } from './manuscript.js';
import { readTracked, readComments, scenesIn } from './io/roundtrip.js';
import { BRAND } from '../brand.js';

export type NoteState = 'new' | 'kept' | 'done';
const GENERIC = /^(author|user|editor|owner|microsoft office user|unknown|admin|windows user|reader)$/i;

export class Readers {
  constructor(private store: Store, private ms: Manuscript) {}

  /** Read a beta reader's copy: every comment, with the passage it sits on, filed on its scene. */
  async read(projectId: string, file: { name: string; data: Buffer }, readerName = '') {
    if (!/\.docx$/i.test(file.name)) throw new ValidationError("Bring back the reader's Word file (.docx).");
    const JSZip = (await import('jszip')).default;
    let zip; try { zip = await JSZip.loadAsync(file.data); } catch { throw new ValidationError('That Word file could not be opened.'); }
    const xml = await zip.file('word/document.xml')?.async('string');
    if (!xml) throw new ValidationError('That file has no document in it.');
    const comments = readComments(await zip.file('word/comments.xml')?.async('string'));
    if (!comments.size) throw new ValidationError('This file has no comments in it. Ask your reader to use Word’s comments (Review, then New Comment) on the passages they want to talk about.');
    const byScene = scenesIn(readTracked(xml).paras);
    if (!byScene.size) throw new ValidationError(`This Word file has no scene markers, so its comments cannot be matched to scenes. Send readers a Beta Reader Copy made in ${BRAND.name}, and bring back that file.`);
    const name = readerName.trim();
    const seen = new Set((this.store.db.prepare('SELECT scene_id, reader, body, quote FROM reader_notes WHERE project_id=? AND deleted_at IS NULL').all(projectId) as Row[]).map((r) => `${r.scene_id}|${r.reader}|${r.body}|${r.quote}`));
    let added = 0, missing = 0, again = 0; const readers = new Set<string>(); const scenes = new Set<string>();
    this.store.batch({ projectId, actor: 'author', reason: `Beta reader notes from "${file.name}"` }, (w) => {
      for (const [sceneId, ps] of byScene) {
        const sc = this.store.get('scenes', sceneId);
        if (!sc || sc.deleted_at || sc.project_id !== projectId) { missing += ps.reduce((a, p) => a + p.comments.length, 0); continue; }
        for (const p of ps) for (const id of p.comments) {
          const c = comments.get(id); if (!c || !c.text.trim()) continue;
          const reader = name || (GENERIC.test(c.author.trim()) ? file.name.replace(/\.docx$/i, '') : c.author.trim());
          const quote = p.segs.filter((s) => s.kind !== 'del').map((s) => s.text).join('').trim().slice(0, 240);
          const key = `${sceneId}|${reader}|${c.text.trim()}|${quote}`;
          if (seen.has(key)) { again++; continue; }
          seen.add(key);
          w.insert('reader_notes', { project_id: projectId, scene_id: sceneId, reader, quote, body: c.text.trim(), file: file.name, state: 'new' });
          added++; readers.add(reader); scenes.add(sceneId);
        }
      }
    });
    return { added, again, missing, readers: [...readers], scenes: scenes.size };
  }

  /** Every note, gathered by scene in book order, with how many readers spoke on each. */
  inbox(projectId: string) {
    const outline = this.ms.outline(projectId);
    const order = new Map<string, { n: number; title: string; chapter: number }>();
    outline.forEach((c, ci) => (c.scenes as Row[]).forEach((s) => order.set(s.id as string, { n: order.size, title: String(s.title || 'Untitled scene'), chapter: ci + 1 })));
    const notes = this.store.db.prepare('SELECT id, scene_id, reader, quote, body, file, state, created_at FROM reader_notes WHERE project_id=? AND deleted_at IS NULL ORDER BY created_at').all(projectId) as Row[];
    const scenes = new Map<string, { sceneId: string; title: string; chapter: number; readers: string[]; notes: Row[] }>();
    for (const n of notes) {
      const where = order.get(n.scene_id as string); if (!where) continue;
      const s = scenes.get(n.scene_id as string) ?? { sceneId: n.scene_id as string, title: where.title, chapter: where.chapter, readers: [], notes: [] };
      s.notes.push(n); if (!s.readers.includes(n.reader as string)) s.readers.push(n.reader as string);
      scenes.set(n.scene_id as string, s);
    }
    const list = [...scenes.values()].sort((a, b) => order.get(a.sceneId)!.n - order.get(b.sceneId)!.n);
    return { readers: [...new Set(notes.map((n) => n.reader as string))], open: notes.filter((n) => n.state !== 'done').length, scenes: list };
  }

  /** The notes on one scene that are still open, for the line above the page. */
  onScene(sceneId: string) {
    const rows = this.store.db.prepare("SELECT id, reader, quote, body, state FROM reader_notes WHERE scene_id=? AND deleted_at IS NULL AND state<>'done' ORDER BY created_at").all(sceneId) as Row[];
    return { notes: rows, readers: [...new Set(rows.map((r) => r.reader as string))] };
  }

  setState(id: string, state: NoteState) {
    const cur = this.store.get('reader_notes', id);
    if (!cur || cur.deleted_at) throw new ValidationError('That note is no longer here.');
    this.store.batch({ projectId: cur.project_id as string, actor: 'author', reason: state === 'done' ? 'Beta reader note dealt with' : 'Beta reader note kept' }, (w) => w.update('reader_notes', id, { state }));
    return { ok: true };
  }
}
