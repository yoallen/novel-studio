import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Progress } from '../src/core/progress.js';
import { Authorship } from '../src/core/authorship.js';
import { authorshipPdf } from '../src/core/io/authorshipReport.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
const words = (n: number) => Array.from({ length: n }, (_, i) => (i === 0 ? 'Lighthouse' : 'tide')).join(' ');

function setup() {
  env = freshStore();
  const p = env.brain.createProject('The Keeper of Gull Point');
  env.brain.updateSettings(p.id as string, { authorName: 'Yolanda Allen' });
  const ch = env.ms.addChapter(p.id as string);
  const at = (sceneId: string, when: string) => {
    const last = env.store.db.prepare('SELECT id FROM scene_revisions WHERE scene_id=? ORDER BY rowid DESC LIMIT 1').get(sceneId) as { id: string };
    env.store.db.prepare('UPDATE scene_revisions SET created_at=? WHERE id=?').run(when, last.id);
    return last.id;
  };
  const save = (sceneId: string, total: number, when: string, pasted?: number) => {
    const sc = env.ms.scene(sceneId);
    env.ms.saveScene(sceneId, { doc: env.doc(words(total)), expectVersion: sc.prose_version as number, pasted });
    return at(sceneId, when);
  };
  return { pid: p.id as string, ch, save, at, auth: new Authorship(env.store, env.brain), progress: new Progress(env.store, env.ms) };
}

describe('the Authorship Record', () => {
  it('keeps typed words apart from pasted and imported ones, and names where each came from', () => {
    const { pid, ch, save, at, auth } = setup();
    const a = env.ms.addScene(ch.id as string, { title: 'The empty boat' });
    save(a.id as string, 300, '2026-11-02T15:00:00.000Z');
    const pasteRev = save(a.id as string, 800, '2026-11-03T15:00:00.000Z', 450); // 450 pasted, 50 typed
    const b = env.ms.addScene(ch.id as string, { title: 'The lamp at dusk', text: words(1000), reason: 'import: Gull Point draft.docx' });
    const importRev = at(b.id as string, '2026-11-04T15:00:00.000Z');
    const r = auth.record(pid, 'UTC');
    expect(r).toMatchObject({ title: 'The Keeper of Gull Point', author: 'Yolanda Allen', typed: 350, brought: 1450, claimed: 0, yours: 350, days: 2, firstDay: '2026-11-02', lastDay: '2026-11-03' });
    expect(r.pieces.map((p) => [p.id, p.kind, p.words, p.from])).toEqual([[pasteRev, 'paste', 450, null], [importRev, 'import', 1000, 'Gull Point draft.docx']]);
    expect(r.scenes.map((s) => [s.title, s.versions])).toEqual([['The empty boat', 2], ['The lamp at dusk', 1]]);
    // Counts, dates and titles only: none of her words.
    expect(JSON.stringify(r)).not.toContain('Lighthouse');
  });

  it('This Was Mine counts a piece as her writing, in the record and in her daily words, on the day it came in', () => {
    const { pid, ch, save, at, auth, progress } = setup();
    const a = env.ms.addScene(ch.id as string, { title: 'The empty boat' });
    const pasteRev = save(a.id as string, 600, '2026-11-03T15:00:00.000Z', 500);
    const b = env.ms.addScene(ch.id as string, { title: 'The lamp at dusk', text: words(1000), reason: 'import: notes.docx' });
    const importRev = at(b.id as string, '2026-11-05T15:00:00.000Z');
    expect(progress.dailyWords(pid, 'UTC').get('2026-11-03')).toBe(100);
    expect(auth.mark(pid, pasteRev, { mine: true, note: 'My notes from the ferry' })).toEqual({ mine: true, note: 'My notes from the ferry' });
    auth.mark(pid, importRev, { mine: true });
    expect(progress.dailyWords(pid, 'UTC').get('2026-11-03')).toBe(600);
    expect(progress.dailyWords(pid, 'UTC').get('2026-11-05')).toBe(1000);
    const r = auth.record(pid, 'UTC');
    expect(r).toMatchObject({ typed: 100, claimed: 1500, brought: 0, yours: 1600, days: 2 });
    expect(r.pieces[0]).toMatchObject({ mine: true, note: 'My notes from the ferry' });
    auth.mark(pid, pasteRev, { mine: false });
    expect(progress.dailyWords(pid, 'UTC').get('2026-11-03')).toBe(100);
  });

  it('only pasted or brought-in words can be marked', () => {
    const { pid, ch, save, auth } = setup();
    const a = env.ms.addScene(ch.id as string);
    const typed = save(a.id as string, 200, '2026-11-02T15:00:00.000Z');
    expect(() => auth.mark(pid, typed, { mine: true })).toThrow(/Only pasted or brought-in words/);
  });

  it('makes a report of counts, dates and titles, never the book itself', async () => {
    const { pid, ch, save, auth } = setup();
    const a = env.ms.addScene(ch.id as string, { title: 'The empty boat' });
    save(a.id as string, 300, '2026-11-02T15:00:00.000Z');
    save(a.id as string, 900, '2026-11-03T15:00:00.000Z', 400);
    const pdf = await authorshipPdf(auth.record(pid, 'UTC'), { showBoard: false, now: new Date('2026-12-06T18:30:00') });
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    let text = '';
    for (let i = 1; i <= doc.numPages; i++) text += (await (await doc.getPage(i)).getTextContent()).items.map((x: any) => x.str).join(' ') + ' ';
    expect(text).toContain('The Authorship Record');
    expect(text).toContain('The Keeper of Gull Point');
    expect(text).toContain('6:30 p.m.');
    expect(text).toContain('The empty boat');
    expect(text).not.toContain('Lighthouse');
    expect(text).not.toContain('tide');
    expect(text).not.toMatch(/—/);
  });
});
