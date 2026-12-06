import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Importer } from '../src/core/io/importer.js';
import { ManuscriptPlan } from '../src/core/io/manuscript-import.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Exporter } from '../src/core/io/exporter.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

describe('parts from imports', () => {
  it('a "Part One" heading in a manuscript makes its first chapter open that part', async () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const im = new Importer(env.store, env.brain, env.ms, st);
    const md = '# Part One: Winter\n\n## Chapter 1\n\nThe boat came in on the morning tide with nobody in it.\n\n## Chapter 2\n\nCyrus towed it out of sight.\n\n# Part Two: The Inquest\n\n## Chapter 3\n\nThe harbor office was full.\n';
    const r = await im.startManuscript(pid, { name: 'gull-point.md', data: Buffer.from(md) });
    expect((r.plan as ManuscriptPlan).chapters.map((c) => c.title)).toEqual(['Chapter 1', 'Chapter 2', 'Chapter 3']);
    im.applyManuscript(r.id);
    expect(env.ms.outline(pid).map((c) => [c.title, c.part_title])).toEqual([['Chapter 1', 'Part One: Winter'], ['Chapter 2', ''], ['Chapter 3', 'Part Two: The Inquest']]);
    // And the export prints each part on its own page before its first chapter.
    const ex = new Exporter(env.store, env.brain, env.ms, st, new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st)));
    const book = ex.book(pid, { manuscript: true, sections: [], includePrivate: false, includeExamples: false, chapterHeading: 'number', options: {} } as never);
    expect(book.chapters.map((c) => c.part ?? null)).toEqual(['Part One: Winter', null, 'Part Two: The Inquest']);
    const { toMarkdown } = await import('../src/core/io/writers.js') as any;
    if (toMarkdown) expect(String(toMarkdown(book, { sceneBreak: '* * *', sceneTitles: false, titlePage: false, manuscriptFormat: false, chapterOnNewPage: true }))).toMatch(/# Part One: Winter\n\n## Chapter 1/);
  });
});
