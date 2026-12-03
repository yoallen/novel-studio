// Versions and file names (Yolanda, 2026-12-03): each book chooses how its files are named, when the version goes
// up and where the stamp goes; each document keeps its own number.
import { describe, it, expect, afterEach } from 'vitest';
import JSZip from 'jszip';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Exporter, type ExportRequest } from '../src/core/io/exporter.js';
import { planVersion, readVersions, spokenTime, docOf, DEFAULT_VERSIONS } from '../src/core/io/versions.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

function setup() {
  env = freshStore();
  const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
  const st = new Structure(env.store, env.brain, env.ms);
  const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
  const ex = new Exporter(env.store, env.brain, env.ms, st, ct);
  const c = env.ms.addChapter(pid);
  env.ms.addScene(c.id as string, { title: 'The counter', text: 'The rain had found the lamp room again.' });
  const ch = env.brain.createElement(pid, { kind: 'character', title: 'Marisol Vega' }).id as string;
  env.brain.addStatement({ elementId: ch, field: 'occupation', value: 'Keeps the light', status: 'established', speaker: { kind: 'author' } });
  const change = () => env.ms.addScene(c.id as string, { text: `Marisol counted the drips, ${Math.random()}.` });
  return { pid, ex, change };
}
const MS: ExportRequest = { format: 'docx', manuscript: true, sections: [], includePrivate: false, includeExamples: true, chapterHeading: 'number_title', options: { titlePage: true } };
const BINDER: ExportRequest = { ...MS, manuscript: false, sections: ['characters', 'beats', 'places', 'set_pieces', 'open_decisions', 'setups_payoffs'] };
const PROFILES: ExportRequest = { ...MS, manuscript: false, sections: ['characters'], options: { titlePage: false } };
const STAMP = /(.+, )?Version \d+, [A-Z][a-z]+ \d{1,2}, \d{4}, \d{1,2}:\d{2} [ap]\.m\./;

async function docxText(data: Buffer) {
  const zip = await JSZip.loadAsync(data);
  return (await Promise.all(Object.values(zip.files).filter((f) => /^word\/(document|footer\d*)\.xml$/.test(f.name)).map((f) => f.async('string')))).join('\n').replace(/<[^>]+>/g, '');
}

describe('versions and file names', () => {
  it('writes the date and time the way people read them, and file times that sort', () => {
    expect(spokenTime(new Date(2026, 11, 3, 6, 55))).toBe('December 3, 2026, 6:55 a.m.');
    expect(spokenTime(new Date(2026, 11, 3, 18, 5))).toBe('December 3, 2026, 6:05 p.m.');
    expect(spokenTime(new Date(2026, 11, 3, 0, 0))).toBe('December 3, 2026, 12:00 a.m.');
    const p = planVersion({ vs: { ...DEFAULT_VERSIONS, numbers: { ...DEFAULT_VERSIONS.numbers, planning: 3 } }, state: {}, key: 'planning', whole: true, hash: 'x', now: new Date(2026, 11, 3, 6, 55), title: 'The Keeper of Gull Point' });
    expect(p.stem).toBe('The Keeper of Gull Point Planning Binder v4 2026-12-03 0655');
    expect(p.stamp).toBe('Planning Binder, Version 4, December 3, 2026, 6:55 a.m.');
  });

  it('knows which document an export is', () => {
    expect(docOf(MS)).toEqual({ key: 'manuscript', whole: true });
    expect(docOf({ ...MS, chapterIds: ['a'] })).toEqual({ key: 'manuscript', whole: false });
    expect(docOf({ ...MS, draftId: 'd' }).key).toBeNull();
    expect(docOf(BINDER).key).toBe('planning');
    expect(docOf(PROFILES).key).toBe('profiles');
    expect(docOf({ ...MS, manuscript: false, sections: ['timeline'] }).key).toBeNull();
    expect(readVersions({ naming: 'nonsense', numbers: { manuscript: -4 } })).toEqual(DEFAULT_VERSIONS);
  });

  it('Every Time I Export: a changed draft is a new version; the same draft in another format keeps its number', async () => {
    const { pid, ex, change } = setup();
    const a = await ex.export(pid, MS);
    expect(a.filename).toMatch(/^The Keeper of Gull Point v1 \d{4}-\d{2}-\d{2} \d{4}\.docx$/);
    const b = await ex.export(pid, { ...MS, format: 'pdf' });
    expect(b.version).toBe(1);
    change();
    const c = await ex.export(pid, MS);
    expect(c.version).toBe(2);
    // Each document counts on its own.
    expect((await ex.export(pid, BINDER)).filename).toMatch(/ Planning Binder v1 /);
    expect((await ex.export(pid, PROFILES)).filename).toMatch(/ Character Profiles v1 /);
    expect(env.brain.settings(pid).versions.numbers).toEqual({ manuscript: 2, planning: 1, profiles: 1, beatsheet: 0 });
  });

  it('Only When I Say So: the version goes up only when she ticks the box, from the number she set', async () => {
    const { pid, ex, change } = setup();
    env.brain.updateSettings(pid, { versions: { naming: 'version', when: 'say_so', stamp: 'title', numbers: { manuscript: 7, planning: 0, profiles: 0, beatsheet: 0 } } });
    change();
    expect((await ex.export(pid, MS)).filename).toBe('The Keeper of Gull Point v7.docx');
    const r = await ex.export(pid, { ...MS, newVersion: true });
    expect(r.filename).toBe('The Keeper of Gull Point v8.docx');
    expect(await docxText(r.data as Buffer)).toContain('Version 8, ');
    // Some chapters only: the version they belong to, and nothing moves.
    const part = await ex.export(pid, { ...MS, chapterIds: [env.ms.outline(pid)[0]!.id as string], newVersion: true });
    expect(part.filename).toBe('The Keeper of Gull Point (chapters 1) v8.docx');
    expect(env.brain.settings(pid).versions.numbers.manuscript).toBe(8);
  });

  it('Date, With a Letter When Needed: a second changed file the same day gets b', async () => {
    const { pid, ex, change } = setup();
    env.brain.updateSettings(pid, { versions: { ...readVersions({}), naming: 'date_letter' } });
    const a = await ex.export(pid, MS);
    expect(a.filename).toMatch(/^The Keeper of Gull Point \d{4}-\d{2}-\d{2}\.docx$/);
    expect((await ex.export(pid, { ...MS, format: 'rtf' })).filename).toMatch(/\d{2}\.rtf$/);
    change();
    expect((await ex.export(pid, MS)).filename).toMatch(/ b\.docx$/);
  });

  it('stamps every format where she chose, and leaves it out when she chose no stamp', async () => {
    const { pid, ex } = setup();
    for (const stamp of ['title', 'foot'] as const) {
      env.brain.updateSettings(pid, { versions: { ...readVersions({}), stamp } });
      for (const format of ['docx', 'rtf', 'odt', 'epub', 'html', 'md', 'txt'] as const) {
        for (const req of [MS, PROFILES]) {
          const r = await ex.export(pid, { ...req, format });
          let text: string;
          if (format === 'docx') text = await docxText(r.data as Buffer);
          else if (['odt', 'epub'].includes(format)) { const zip = await JSZip.loadAsync(r.data as Buffer); text = (await Promise.all(Object.values(zip.files).filter((f) => !f.dir).map((f) => f.async('string')))).join('\n'); }
          else text = (r.data as Buffer).toString('latin1');
          expect(STAMP.test(text), `${stamp} ${format} ${req.manuscript ? 'manuscript' : 'profiles'}`).toBe(true);
          expect(r.verification.ok).toBe(true);
        }
      }
      const pdf = await ex.export(pid, { ...MS, format: 'pdf' });
      expect(pdf.verification.ok).toBe(true);
      // A title page and one chapter are two pages: the stamp and the page number stay on the page they belong to.
      const pages = (d: Buffer) => (d.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
      expect(pages(pdf.data as Buffer)).toBe(2);
    }
    env.brain.updateSettings(pid, { versions: { ...readVersions({}), stamp: 'none' } });
    expect(STAMP.test((await ex.export(pid, { ...MS, format: 'txt' })).data.toString())).toBe(false);
  });
});
