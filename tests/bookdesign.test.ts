import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { typeset, toBookPdf, toBookEpub } from '../src/core/io/bookdesign';
import * as C from '../src/core/io/bookChoices';
import { settingsOf } from '../src/core/settings';

const P = 'The lighthouse at Gull Point had not been lit in eleven years, and Marisol had stopped counting the nights she climbed its stairs anyway. She told herself it was for the view.';
const sc = (n: number) => ({ title: 's', blocks: Array.from({ length: n }, () => ({ type: 'p' as const, runs: [{ text: P }] })) });
const book = { title: 'The Keeper of Gull Point', author: 'Nadia Simone Brooks', extras: [], chapters: ['The Brass Key', 'Chapter 2', 'What the Tide Keeps'].map((t, i) => ({ number: i + 1, title: t, heading: t, scenes: [sc(10), sc(8)] })) };

describe('Book Design', () => {
  it('sets every look into pages, with chapters, running heads and page numbers', async () => {
    for (const k of C.MUSE_ORDER) {
      const d = C.bookDesignOf({ ...C.MUSES[k].look, matter: { dedication: 'For my grandchildren' } });
      const ts = await typeset(book, d, 2026);
      expect(ts.chapters.map((c) => c.number)).toEqual([1, 2, 3]);
      expect(ts.chapters[1]!.title).toBe(''); // "Chapter 2" is only a number
      const first = ts.pages[ts.chapters[0]!.page]!;
      expect(first.side).toBe('recto'); // the first chapter opens on a right-hand page
      expect(first.folio).toBe(String(ts.chapters[0]!.page + 1)); // numbered from the first page of the book
      expect(ts.pages[0]!.folio).toBeNull(); // the title page carries no number
      if (d.rectoChapters) for (const c of ts.chapters) expect(ts.pages[c.page]!.side).toBe('recto');
      const text = ts.pages.flatMap((p) => p.items).filter((x) => x.k === 't').map((x) => (x as { segs: { t: string }[] }).segs.map((g) => g.t).join('')).join(' ');
      expect(text).toContain('For my grandchildren');
      expect(text).toContain('Copyright © 2026 by Nadia Simone Brooks');
    }
  });

  it('keeps every line inside the page', async () => {
    const d = C.bookDesignOf({ trim: '5x8' });
    const ts = await typeset(book, d);
    for (const p of ts.pages) for (const it of p.items) if (it.k === 't') { expect(it.x).toBeGreaterThanOrEqual(0); expect(it.y).toBeLessThanOrEqual(ts.h); }
  });

  it('makes a print PDF at trim size and an e-book with the design inside', async () => {
    const d = C.bookDesignOf({ ...C.MUSES.calliope.look, trim: '5.5x8.5' });
    const ts = await typeset(book, d);
    const pdf = await toBookPdf(ts, d, { title: book.title, author: book.author });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1')).toMatch(/MediaBox \[0 0 396 612\]/);
    const epub = await JSZip.loadAsync(await toBookEpub(book, d, 'x'));
    expect(await epub.file('mimetype')!.async('string')).toBe('application/epub+zip');
    expect(Object.keys(epub.files).some((f) => f.endsWith('.woff'))).toBe(true);
    expect(await epub.file('OEBPS/chapter-1.xhtml')!.async('string')).toContain('Chapter');
  });

  it('reads any stored value safely, and a new novel starts with Clio at 6 x 9', () => {
    expect(C.bookDesignOf({ muse: 'nobody', trim: '99x99' })).toEqual(C.DEFAULT_BOOK_DESIGN);
    expect(settingsOf({}).bookDesign.muse).toBe('clio');
    expect(C.numberWord(42)).toBe('Forty-Two');
    expect(C.numberWord(103)).toBe('One Hundred Three');
  });

  it('uses no em dashes in anything she reads', () => {
    expect(JSON.stringify(C)).not.toMatch(/—/);
    expect(C.defaultCopyright('A', 2026)).not.toMatch(/—/);
  });
});
