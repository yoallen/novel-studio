// Book Design's typesetter. The whole book is set once into pages of placed words and ornaments; the print PDF
// draws those pages, and the window draws the very same pages for the preview, so what she sees is what prints.
// Her manuscript is read, never written.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { Book } from './writers.js';
import type { Block, Run } from './blocks.js';
import { BookDesign, INKS, TRIMS, ORNAMENT_PATHS, OrnamentKey, defaultCopyright, numberWord } from './bookChoices.js';

const require = createRequire(import.meta.url);

export type FontKey = 'R' | 'I' | 'B' | 'BI' | 'D';
/** A piece of text in one face. `sc`: set as small capitals. */
export interface Seg { t: string; f: FontKey; sc?: boolean }
/** Text placed with its baseline at y. `c`: in the book's ink rather than black. `tr`: letter spacing in points. */
export interface TextItem { k: 't'; x: number; y: number; s: number; segs: Seg[]; c?: 1; tr?: number }
/** An ornament, centered on (x, y), `w` wide. */
export interface OrnItem { k: 'o'; o: OrnamentKey; x: number; y: number; w: number }
export type Item = TextItem | OrnItem;
export interface Page { side: 'recto' | 'verso'; folio: string | null; part: 'front' | 'chapter' | 'back' | 'blank'; chapter?: number; items: Item[] }
export interface Typeset { w: number; h: number; ink: string; pages: Page[]; chapterStarts: number[]; chapters: { page: number; number: number; title: string }[] }

const PT = 72;
const SC = 0.8; // small capitals: capitals at this size

function fontFiles(type: BookDesign['type']): Record<FontKey, Buffer> {
  const f = (pkg: string, file: string) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));
  const display = f('libre-caslon-display', 'libre-caslon-display-latin-400-normal.woff');
  if (type === 'literata') return { R: f('literata', 'literata-latin-400-normal.woff'), I: f('literata', 'literata-latin-400-italic.woff'), B: f('literata', 'literata-latin-700-normal.woff'), BI: f('literata', 'literata-latin-700-italic.woff'), D: display };
  const bold = f('libre-caslon-text', 'libre-caslon-text-latin-700-normal.woff');
  // Caslon has no bold italic; bold stands in for it.
  return { R: f('libre-caslon-text', 'libre-caslon-text-latin-400-normal.woff'), I: f('libre-caslon-text', 'libre-caslon-text-latin-400-italic.woff'), B: bold, BI: bold, D: display };
}

async function newDoc(d: BookDesign, w: number, h: number, info?: { title: string; author: string }) {
  const PDFDocument = (await import('pdfkit')).default;
  const doc = new PDFDocument({ size: [w, h], margin: 0, autoFirstPage: false, info: info ? { Title: info.title, Author: info.author, Creator: info.author, Producer: info.author } : undefined });
  for (const [k, buf] of Object.entries(fontFiles(d.type))) doc.registerFont(k, buf);
  return doc;
}

const fontOf = (r: Run): FontKey => (r.b && r.i ? 'BI' : r.b ? 'B' : r.i ? 'I' : 'R');
const straighten = (t: string) => t.replace(/\s+/g, ' ');

/** Set the whole book into pages. */
export async function typeset(book: Book, d: BookDesign, year = new Date().getFullYear()): Promise<Typeset> {
  const trim = TRIMS[d.trim];
  const W = trim.w * PT, H = trim.h * PT;
  const doc = await newDoc(d, W, H);
  const big = trim.w >= 6;
  const size = (big ? 11 : 10.5) - (d.type === 'literata' ? 0.5 : 0);
  const lead = Math.round(size * 1.4 * 10) / 10;
  const M = big ? { top: 58, bottom: 62, inner: 60, outer: 46 } : { top: 52, bottom: 58, inner: 56, outer: 42 };
  const textW = W - M.inner - M.outer;
  const rows = Math.floor((H - M.top - M.bottom - size) / lead) + 1;
  const baseline = (row: number) => M.top + size + row * lead;
  const widths = new Map<string, number>();
  const segW = (g: Seg, s: number, tr = 0) => {
    const key = `${g.f}|${g.sc ? 1 : 0}|${s}|${tr}|${g.t}`;
    let v = widths.get(key);
    if (v === undefined) {
      const sz = g.sc ? s * SC : s; const text = g.sc ? g.t.toUpperCase() : g.t;
      v = doc.font(g.f).fontSize(sz).widthOfString(text) + (g.sc || tr ? (tr || s * 0.06) * text.length : 0);
      widths.set(key, v);
    }
    return v;
  };
  const textWidth = (segs: Seg[], s: number, tr = 0) => segs.reduce((a, g) => a + segW(g, s, tr), 0);
  const space = segW({ t: ' ', f: 'R' }, size);

  const pages: Page[] = [];
  const chapterStarts: number[] = [];
  const chapters: Typeset['chapters'] = [];
  let page = null as unknown as Page;
  let row = 0;
  let chapterHead = '';
  const left = () => (page.side === 'recto' ? M.inner : M.outer);
  // Pages are numbered from the first page of the book, as novels are; the number is printed only on pages of text.
  const open = (part: Page['part'], chapter?: number) => {
    const side = pages.length % 2 === 0 ? 'recto' : 'verso';
    page = { side, folio: part === 'chapter' || part === 'back' ? String(pages.length + 1) : null, part, chapter, items: [] };
    pages.push(page); row = 0;
  };
  /** The text runs on to the next page of the same part. */
  const more = () => open(page.part === 'blank' ? 'chapter' : page.part, page.chapter);
  const toRecto = () => { if (pages.length % 2 === 1) open('blank'); };
  const ink = (it: TextItem) => { it.c = 1; return it; };
  const place = (segs: Seg[], s: number, y: number, align: 'left' | 'center' | 'right', box = { x: left(), w: textW }, extra: Partial<TextItem> = {}) => {
    const w = textWidth(segs, s, extra.tr ?? 0);
    const x = align === 'left' ? box.x : align === 'center' ? box.x + (box.w - w) / 2 : box.x + box.w - w;
    const it: TextItem = { k: 't', x, y, s, segs, ...extra };
    page.items.push(it);
    return it;
  };
  /** A short line of display text, wrapped to the measure, centered. Returns the baseline after it. */
  const centered = (text: string, f: FontKey, s: number, y: number, step: number, extra: Partial<TextItem> = {}) => {
    const sc = extra.segs?.[0]?.sc; const tr = extra.tr ?? 0;
    const words = text.split(/\s+/).filter(Boolean);
    const wOf = (ws: string[]) => textWidth([{ t: ws.join(' '), f, sc }], s, tr);
    const max = textW * 0.86;
    // As few lines as fit, then balanced, so a title never leaves one word alone on its last line.
    let n = 1; while (n < words.length && !fits(n)) n++;
    function split(k: number): string[][] {
      const total = wOf(words); const target = total / k; const out: string[][] = []; let cur: string[] = [];
      for (const w of words) { if (cur.length && out.length < k - 1 && wOf([...cur, w]) > target * 1.08) { out.push(cur); cur = [w]; } else cur.push(w); }
      out.push(cur); return out;
    }
    function fits(k: number) { return split(k).every((l) => wOf(l) <= max); }
    const lines = split(n).map((l) => l.join(' '));
    lines.forEach((l, i) => { ink(place([{ t: l, f, sc }], s, y + i * step, 'center', undefined, { tr: extra.tr })); });
    return y + (lines.length - 1) * step;
  };

  // ----- paragraphs -----
  type Word = Seg[];
  const wordsOf = (runs: Run[]): Word[] => {
    const out: Word[] = []; let cur: Word = [];
    for (const r of runs) {
      const parts = straighten(r.text).split(/( )/);
      for (const p of parts) {
        if (p === ' ') { if (cur.length) out.push(cur); cur = []; continue; }
        if (p) cur.push({ t: p, f: fontOf(r) });
      }
    }
    if (cur.length) out.push(cur);
    return out;
  };
  const wordW = (w: Word, s = size) => textWidth(w, s);

  interface ParaOpts { indent: number; align?: 'center' | 'right'; quote?: boolean; drop?: boolean; leadIn?: boolean; s?: number; noJustify?: boolean }
  const paragraph = (runs: Run[], o: ParaOpts) => {
    let words = wordsOf(runs);
    if (!words.length) { row++; return; }
    const s = o.s ?? size;
    let cap: { segs: Seg[]; w: number; size: number } | null = null;
    if (o.drop) {
      // The first letter, with any opening quotation mark, set three lines tall.
      const first = words[0]!; const g0 = first[0]!; const m = /^([“"'‘]?\p{L})(.*)$/su.exec(g0.t);
      if (m) {
        const capSize = (2 * lead + s * 0.7) / 0.7;
        const capSeg: Seg[] = [{ t: m[1]!, f: 'D' }];
        cap = { segs: capSeg, size: capSize, w: textWidth(capSeg, capSize) + s * 0.35 };
        const rest = [{ ...g0, t: m[2]! }, ...first.slice(1)].filter((g) => g.t);
        words = rest.length ? [rest, ...words.slice(1)] : words.slice(1);
      }
    }
    if (o.leadIn) {
      // The opening words in small capitals, as a book eases the reader in.
      const n = Math.min(words.length, cap ? 3 : 4);
      for (let i = 0; i < n; i++) words[i] = words[i]!.map((g) => ({ t: g.t, f: 'R', sc: true }));
    }
    const inset = o.quote ? s * 1.6 : 0;
    const box = { w: textW - inset * 2 };
    const avail = (i: number) => box.w - (cap && i < 3 ? cap.w : 0) - (i === 0 ? o.indent : 0);
    // greedy wrap
    const lines: Word[][] = []; let cur: Word[] = []; let curW = 0;
    for (const w of words) {
      const ww = wordW(w, s);
      if (cur.length && curW + space + ww > avail(lines.length)) { lines.push(cur); cur = [w]; curW = ww; }
      else { curW += (cur.length ? space : 0) + ww; cur.push(w); }
    }
    if (cur.length) lines.push(cur);
    // An opening line alone at the foot of a page waits for the next page.
    if (row === rows - 1 && lines.length > 1) more();
    if (row >= rows) more();
    if (cap) {
      if (row + 2 >= rows) more();
      page.items.push(ink({ k: 't', x: left() + inset, y: baseline(row + 2), s: cap.size, segs: cap.segs }));
    }
    lines.forEach((ln, i) => {
      // The last line of a paragraph never stands alone at the top of a page: the line before goes with it.
      if (row === rows - 1 && i === lines.length - 2 && i >= 1) more();
      if (row >= rows) more();
      const y = baseline(row);
      const x0 = left() + inset + (cap && i < 3 ? cap.w : 0) + (i === 0 ? o.indent : 0);
      const a = avail(i);
      const natural = ln.reduce((t, w) => t + wordW(w, s), 0);
      const last = i === lines.length - 1;
      if (o.align === 'center' || o.align === 'right') {
        const segs = ln.flatMap((w, j) => (j ? [{ t: ' ', f: 'R' as FontKey }, ...w] : w));
        place(segs, s, y, o.align, { x: x0, w: a });
      } else if (last || o.noJustify || ln.length < 2) {
        const segs = ln.flatMap((w, j) => (j ? [{ t: ' ', f: 'R' as FontKey }, ...w] : w));
        page.items.push({ k: 't', x: x0, y, s, segs });
      } else {
        const gap = (a - natural) / (ln.length - 1);
        let x = x0;
        for (const w of ln) { page.items.push({ k: 't', x, y, s, segs: w }); x += wordW(w, s) + gap; }
      }
      row++;
    });
  };

  const breakAt = (o: OrnamentKey) => {
    if (row + 2 > rows) more();
    if (o === 'space') { if (row > 0) row++; return; }
    const y = (baseline(row) + baseline(row + 1)) / 2 - size * 0.33;
    if (o === 'stars') place([{ t: '*\u00a0\u00a0\u00a0*\u00a0\u00a0\u00a0*', f: 'R' }], size, y + size * 0.4, 'center');
    else page.items.push({ k: 'o', o, x: left() + textW / 2, y, w: o === 'rule' ? 40 : 46 });
    row += 2;
  };

  const blocks = (bs: Block[], afterBreak: { v: boolean }, first: { drop: boolean; leadIn: boolean }) => {
    for (const b of bs) {
      if (b.type === 'break' && b.page) { if (row > 0) more(); afterBreak.v = true; continue; }
      if (b.type === 'break') { breakAt(d.sceneBreak); afterBreak.v = true; continue; }
      if (b.type === 'h') { if (row > 0) row++; paragraph(b.runs.map((r) => ({ ...r, i: true })), { indent: 0, align: 'center' }); row++; afterBreak.v = true; continue; }
      const noIndent = afterBreak.v || !!b.align || !!b.quote;
      paragraph(b.runs, { indent: noIndent ? 0 : size * 1.4, align: b.align, quote: b.quote, drop: first.drop, leadIn: first.leadIn });
      first.drop = false; first.leadIn = false; afterBreak.v = false;
    }
  };

  // ----- front matter -----
  const author = book.author || '';
  const m = d.matter;
  if (m.titlePage) {
    open('front');
    const ty = H * 0.3;
    const after = centered(book.title, 'D', big ? 30 : 27, ty, (big ? 30 : 27) * 1.12);
    page.items.push({ k: 'o', o: d.sceneBreak === 'stars' || d.sceneBreak === 'space' ? 'rule' : d.sceneBreak, x: W / 2, y: after + 30, w: 52 });
    if (author) ink(place([{ t: author, f: 'R', sc: true }], 12, after + 66, 'center', { x: left(), w: textW }, { tr: 1.6 }));
  }
  if (m.copyright) {
    if (pages.length % 2 === 0) open('blank');
    open('front');
    const text = (m.copyrightText.trim() || defaultCopyright(author, year)).split('\n');
    const small = size * 0.78; const step = small * 1.4;
    // Set from the foot of the page upward, as copyright pages are.
    const measure = textW;
    const wrapped: string[] = [];
    for (const para of text) {
      if (!para.trim()) { wrapped.push(''); continue; }
      let line = '';
      for (const w of para.split(/\s+/)) { const t = line ? `${line} ${w}` : w; if (line && textWidth([{ t, f: 'R' }], small) > measure) { wrapped.push(line); line = w; } else line = t; }
      wrapped.push(line);
    }
    const bottom = H - M.bottom;
    wrapped.forEach((l, i) => { if (l) page.items.push({ k: 't', x: left(), y: bottom - (wrapped.length - 1 - i) * step, s: small, segs: [{ t: l, f: 'R' }] }); });
  }
  if (m.dedication.trim()) {
    toRecto(); open('front');
    const ded = m.dedication.trim().split(/\n+/);
    let y = H * 0.32;
    for (const p of ded) { y = centered(p, 'I', size * 1.05, y, lead) + lead * 1.2; }
  }

  // ----- chapters -----
  const heads = d.runningHeads;
  book.chapters.forEach((c, ci) => {
    if (ci === 0 || d.rectoChapters) toRecto();
    open('chapter', c.number);
    chapterStarts.push(pages.length - 1);
    chapters.push({ page: pages.length - 1, number: c.number, title: c.title && !/^chapter\s+\d+$/i.test(c.title.trim()) ? c.title : '' });
    const generic = !c.title || /^chapter\s+\d+$/i.test(c.title.trim());
    chapterHead = generic ? `Chapter ${numberWord(c.number)}` : c.title;
    const T = M.top; const cx = W / 2;
    let y = T + lead * 3;
    const orn = d.sceneBreak === 'stars' || d.sceneBreak === 'space' ? null : d.sceneBreak;
    const title = generic ? '' : c.title;
    const titleSize = big ? 21 : 19;
    if (d.opening === 'classic') {
      ink(place([{ t: `Chapter ${numberWord(c.number)}`, f: 'R', sc: true }], size * 1.05, y, 'center', undefined, { tr: 1.8 }));
      if (title) y = centered(title, 'D', titleSize, y + titleSize * 1.9, titleSize * 1.15);
      if (orn) { page.items.push({ k: 'o', o: orn, x: cx, y: y + lead * 1.25, w: 48 }); y += lead * 1.6; }
    } else if (d.opening === 'italic') {
      ink(place([{ t: numberWord(c.number), f: 'I' }], size * 1.45, y, 'center'));
      if (title) y = centered(title, 'I', titleSize * 0.95, y + titleSize * 1.8, titleSize * 1.15);
      if (orn) { page.items.push({ k: 'o', o: orn, x: cx, y: y + lead * 1.25, w: 50 }); y += lead * 1.6; }
    } else if (d.opening === 'numeral') {
      const ns = big ? 58 : 52;
      y = T + ns * 0.95;
      ink(place([{ t: String(c.number), f: 'D' }], ns, y, 'center'));
      page.items.push({ k: 'o', o: 'rule', x: cx, y: y + lead * 1.1, w: 40 });
      y += lead * 1.1;
      if (title) y = centered(title, 'R', size * 1.05, y + lead * 1.6, lead, { tr: 1.6, segs: [{ t: '', f: 'R', sc: true }] });
    } else if (d.opening === 'plain') {
      ink(place([{ t: `Chapter ${c.number}`, f: 'R' }], size * 1.2, y, 'center'));
      if (title) y = centered(title, 'I', titleSize * 0.95, y + titleSize * 1.6, titleSize * 1.15);
    } else {
      // grand
      ink(place([{ t: 'Chapter', f: 'R', sc: true }], size, y - lead, 'center', undefined, { tr: 2.4 }));
      const gs = big ? 36 : 32;
      y = centered(numberWord(c.number), 'D', gs, y + gs * 0.9, gs * 1.05);
      if (title) y = centered(title, 'I', titleSize * 0.85, y + lead * 1.9, titleSize);
      if (orn) { page.items.push({ k: 'o', o: orn, x: cx, y: y + lead * 1.3, w: 56 }); y += lead * 1.6; }
    }
    // The text begins on the first line well clear of the opening, about a third of the way down.
    row = Math.max(Math.ceil((y + lead * 1.6 - M.top - size) / lead), Math.round(rows * 0.3));
    const first = { drop: d.dropCap, leadIn: true };
    const afterBreak = { v: true };
    c.scenes.forEach((sc, si) => {
      if (si > 0) { breakAt(d.sceneBreak); afterBreak.v = true; }
      blocks(sc.blocks, afterBreak, first);
    });
    // running heads for this chapter's pages
    for (let p = chapterStarts[chapterStarts.length - 1]! + 1; p < pages.length; p++) pages[p]!.part === 'chapter' && heads !== 'none' && runHead(pages[p]!, chapterHead);
  });

  function runHead(p: Page, chap: string) {
    const verso = p.side === 'verso';
    const text = heads === 'author-title' ? (verso ? author || book.title : book.title) : (verso ? book.title : chap);
    const y = M.top - 26; const x = verso ? M.outer : M.inner;
    const box = { x, w: textW };
    const prev = page; page = p;
    if (d.folio === 'outside-head') ink(place([{ t: text, f: 'R', sc: true }], size * 0.85, y, 'center', box, { tr: 1.2 }));
    else ink(place([{ t: text, f: 'R', sc: true }], size * 0.85, y, verso ? 'left' : 'right', box, { tr: 1.2 }));
    page = prev;
  }

  // ----- back matter -----
  const backPage = (heading: string, body: string) => {
    toRecto(); open('back');
    const y = M.top + lead * 3;
    centered(heading, 'D', big ? 19 : 17, y, 22);
    row = Math.round(rows * 0.22);
    const af = { v: true };
    for (const p of body.trim().split(/\n+/)) { paragraph([{ text: p }], { indent: af.v ? 0 : size * 1.4 }); af.v = false; }
  };
  if (m.acknowledgments.trim()) backPage('Acknowledgments', m.acknowledgments);
  if (m.about.trim()) backPage('About the Author', m.about);
  if (m.alsoBy.trim()) {
    toRecto(); open('back');
    let y = M.top + lead * 3;
    ink(place([{ t: `Also by ${author || 'the author'}`, f: 'R', sc: true }], size * 1.05, y, 'center', undefined, { tr: 1.8 }));
    y += lead * 2.4;
    for (const t of m.alsoBy.split('\n').map((x) => x.trim()).filter(Boolean)) { y = centered(t, 'I', size * 1.05, y, lead) + lead * 1.1; }
  }

  // ----- page numbers -----
  for (const p of pages) {
    if (!p.folio) continue;
    const verso = p.side === 'verso'; const opening = p.part === 'chapter' && chapterStarts.includes(pages.indexOf(p));
    const x0 = verso ? M.outer : M.inner;
    const prev = page; page = p;
    if (d.folio === 'center-foot' || opening) place([{ t: p.folio, f: 'R' }], size * 0.9, H - M.bottom + 30, 'center', { x: x0, w: textW });
    else if (d.folio === 'outside-foot') place([{ t: p.folio, f: 'R' }], size * 0.9, H - M.bottom + 30, verso ? 'left' : 'right', { x: x0, w: textW });
    else place([{ t: p.folio, f: 'R' }], size * 0.9, M.top - 26, verso ? 'left' : 'right', { x: x0, w: textW });
    page = prev;
  }
  if (!pages.length) open('blank');
  return { w: W, h: H, ink: INKS[d.ink].hex, pages, chapterStarts, chapters };
}

/** Draw the typeset pages into a print PDF at trim size. */
export async function toBookPdf(ts: Typeset, d: BookDesign, info: { title: string; author: string }): Promise<Buffer> {
  const doc = await newDoc(d, ts.w, ts.h, info);
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((res) => doc.on('end', () => res()));
  for (const p of ts.pages) {
    doc.addPage({ size: [ts.w, ts.h], margin: 0 });
    for (const it of p.items) {
      if (it.k === 'o') {
        const path = ORNAMENT_PATHS[it.o]; if (!path) continue;
        const k = it.w / 60;
        doc.save(); doc.translate(it.x - 30 * k, it.y - 7 * k); doc.scale(k); doc.path(path).fill(ts.ink); doc.restore();
        continue;
      }
      let x = it.x;
      for (const g of it.segs) {
        const s = g.sc ? it.s * SC : it.s; const text = g.sc ? g.t.toUpperCase() : g.t;
        const tr = g.sc || it.tr ? it.tr ?? it.s * 0.06 : 0;
        doc.font(g.f).fontSize(s).fillColor(it.c ? ts.ink : '#1a1a1a');
        doc.text(text, x, it.y, { lineBreak: false, baseline: 'alphabetic', characterSpacing: tr });
        x += doc.widthOfString(text) + tr * text.length;
      }
    }
  }
  doc.end();
  await done;
  return Buffer.concat(chunks);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const runsHtml = (runs: Run[]) => runs.map((r) => { let t = esc(r.text).replace(/\n/g, '<br/>'); if (r.i) t = `<em>${t}</em>`; if (r.b) t = `<strong>${t}</strong>`; if (r.u) t = `<u>${t}</u>`; if (r.s) t = `<s>${t}</s>`; return t; }).join('');
const ornSvg = (o: OrnamentKey, ink: string, w = 46) => (ORNAMENT_PATHS[o] ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 14" width="${w}" height="${Math.round((w * 14) / 60)}" aria-hidden="true"><path d="${ORNAMENT_PATHS[o]}" fill="${ink}"/></svg>` : '');

/** The e-book, in the same design: its type, ink, chapter openings, scene breaks and front and back matter. */
export async function toBookEpub(book: Book, d: BookDesign, id: string, year = new Date().getFullYear()): Promise<Buffer> {
  const JSZip = (await import('jszip')).default;
  const ink = INKS[d.ink].hex; const m = d.matter; const author = book.author || '';
  const orn = d.sceneBreak === 'stars' || d.sceneBreak === 'space' ? null : d.sceneBreak;
  const brk = d.sceneBreak === 'space' ? '<p class="break space">&#160;</p>' : d.sceneBreak === 'stars' ? '<p class="break">*&#160;&#160;&#160;*&#160;&#160;&#160;*</p>' : `<p class="break">${ornSvg(d.sceneBreak, ink)}</p>`;
  const xhtml = (title: string, body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" href="book.css"/></head><body>
${body}
</body></html>`;
  const files: { id: string; href: string; title: string; body: string; nav?: boolean }[] = [];
  if (m.titlePage) files.push({ id: 'title', href: 'title.xhtml', title: book.title, body: `<section epub:type="titlepage" class="titlepage"><h1 class="book">${esc(book.title)}</h1><p class="orn">${ornSvg(orn ?? 'rule', ink, 52)}</p>${author ? `<p class="by">${esc(author)}</p>` : ''}</section>` });
  if (m.copyright) files.push({ id: 'copyright', href: 'copyright.xhtml', title: 'Copyright', body: `<section epub:type="copyright-page" class="copyright">${(m.copyrightText.trim() || defaultCopyright(author, year)).split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</section>` });
  if (m.dedication.trim()) files.push({ id: 'dedication', href: 'dedication.xhtml', title: 'Dedication', body: `<section epub:type="dedication" class="dedication">${m.dedication.trim().split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</section>` });
  book.chapters.forEach((c, i) => {
    const generic = !c.title || /^chapter\s+\d+$/i.test(c.title.trim());
    const t = generic ? '' : esc(c.title);
    const head = d.opening === 'classic' ? `<p class="num sc">Chapter ${numberWord(c.number)}</p>${t ? `<h2 class="title">${t}</h2>` : ''}${orn ? `<p class="orn">${ornSvg(orn, ink, 48)}</p>` : ''}`
      : d.opening === 'italic' ? `<p class="num it">${numberWord(c.number)}</p>${t ? `<h2 class="title it">${t}</h2>` : ''}${orn ? `<p class="orn">${ornSvg(orn, ink, 50)}</p>` : ''}`
      : d.opening === 'numeral' ? `<p class="num big">${c.number}</p><p class="orn">${ornSvg('rule', ink, 40)}</p>${t ? `<h2 class="title sc">${t}</h2>` : ''}`
      : d.opening === 'plain' ? `<p class="num">Chapter ${c.number}</p>${t ? `<h2 class="title it">${t}</h2>` : ''}`
      : `<p class="num sc">Chapter</p><p class="num grand">${numberWord(c.number)}</p>${t ? `<h2 class="title it">${t}</h2>` : ''}${orn ? `<p class="orn">${ornSvg(orn, ink, 56)}</p>` : ''}`;
    let first = true; let after = true;
    const body = c.scenes.map((s, si) => (si ? brk : '') + s.blocks.map((b) => {
      if (b.type === 'break') { after = true; return b.page ? '<div class="page-break" style="page-break-after:always;break-after:page"></div>' : brk; }
      if (b.type === 'h') { after = true; return `<p class="sub">${runsHtml(b.runs)}</p>`; }
      const cls = [first ? 'first' : '', first && d.dropCap ? 'drop' : '', after && !first ? 'noindent' : ''].filter(Boolean).join(' ');
      first = false; after = false;
      const p = `<p${cls ? ` class="${cls}"` : ''}${b.align ? ` style="text-align:${b.align}"` : ''}>${runsHtml(b.runs)}</p>`;
      return b.quote ? `<blockquote>${p}</blockquote>` : p;
    }).join('\n')).join('\n');
    files.push({ id: `c${i + 1}`, href: `chapter-${i + 1}.xhtml`, title: generic ? `Chapter ${c.number}` : `Chapter ${c.number}: ${c.title}`, nav: true, body: `<section epub:type="chapter" class="chapter"><header class="opening">${head}</header>${body}</section>` });
  });
  if (m.acknowledgments.trim()) files.push({ id: 'ack', href: 'acknowledgments.xhtml', title: 'Acknowledgments', nav: true, body: `<section epub:type="acknowledgments"><h2 class="title">Acknowledgments</h2>${m.acknowledgments.trim().split(/\n+/).map((p, i) => `<p${i ? '' : ' class="noindent"'}>${esc(p)}</p>`).join('')}</section>` });
  if (m.about.trim()) files.push({ id: 'about', href: 'about.xhtml', title: 'About the Author', nav: true, body: `<section epub:type="appendix"><h2 class="title">About the Author</h2>${m.about.trim().split(/\n+/).map((p, i) => `<p${i ? '' : ' class="noindent"'}>${esc(p)}</p>`).join('')}</section>` });
  if (m.alsoBy.trim()) files.push({ id: 'also', href: 'also-by.xhtml', title: `Also by ${author}`, nav: true, body: `<section class="alsoby"><p class="num sc">Also by ${esc(author || 'the author')}</p>${m.alsoBy.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => `<p class="it">${esc(x)}</p>`).join('')}</section>` });

  const lit = d.type === 'literata';
  const fonts = lit
    ? [['literata-latin-400-normal.woff', 'literata', 'Body', 'normal', 400], ['literata-latin-400-italic.woff', 'literata', 'Body', 'italic', 400], ['literata-latin-700-normal.woff', 'literata', 'Body', 'normal', 700]]
    : [['libre-caslon-text-latin-400-normal.woff', 'libre-caslon-text', 'Body', 'normal', 400], ['libre-caslon-text-latin-400-italic.woff', 'libre-caslon-text', 'Body', 'italic', 400], ['libre-caslon-text-latin-700-normal.woff', 'libre-caslon-text', 'Body', 'normal', 700]];
  fonts.push(['libre-caslon-display-latin-400-normal.woff', 'libre-caslon-display', 'Display', 'normal', 400]);
  const faces = fonts.map(([f, , fam, st, wt]) => `@font-face{font-family:"${fam}";src:url(fonts/${f}) format("woff");font-style:${st};font-weight:${wt}}`).join('\n');
  const css = `${faces}
body{font-family:"Body",serif;line-height:1.45;margin:0 5%}
p{margin:0;text-indent:1.4em;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
p.first,p.noindent,.break+p,blockquote p{text-indent:0}
p.first::first-line{font-variant:small-caps;letter-spacing:.04em}
p.drop::first-letter{font-family:"Display",serif;float:left;font-size:3.6em;line-height:.85;margin:.06em .1em 0 0;color:${ink}}
.opening{text-align:center;margin:3em 0 2.4em;color:${ink}}
.num{text-indent:0;text-align:center;margin:0 0 .6em}
.sc{font-variant:small-caps;letter-spacing:.12em;text-transform:lowercase}
.num.sc{text-transform:none;font-variant:small-caps}
.it{font-style:italic}
.num.big{font-family:"Display",serif;font-size:3.4em;line-height:1;margin:0}
.num.grand{font-family:"Display",serif;font-size:2.4em;line-height:1.1}
h2.title{font-family:"Display",serif;font-weight:normal;font-size:1.6em;line-height:1.2;margin:.2em 0 .6em;text-align:center;color:${ink}}
h2.title.it{font-family:"Body",serif;font-style:italic;font-size:1.45em}
h2.title.sc{font-family:"Body",serif;font-size:1.05em;letter-spacing:.14em}
.orn,.break{text-indent:0;text-align:center;margin:1em 0;color:${ink}}
.break.space{margin:.5em 0}
.sub{text-indent:0;text-align:center;font-style:italic;margin:1em 0}
blockquote{margin:1em 1.6em}
.titlepage{text-align:center;margin-top:30%}
h1.book{font-family:"Display",serif;font-weight:normal;font-size:2.4em;line-height:1.1;margin:0}
.by{text-indent:0;text-align:center;font-variant:small-caps;letter-spacing:.12em;color:${ink}}
.copyright{margin-top:40%;font-size:.8em}
.copyright p{text-indent:0;text-align:left;margin:0 0 .6em}
.dedication{margin-top:30%;text-align:center;font-style:italic}
.dedication p,.alsoby p{text-indent:0;text-align:center;margin:0 0 .8em}
.alsoby{margin-top:20%}`;
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  zip.file('OEBPS/book.css', css);
  for (const [f, pkg] of fonts) zip.file(`OEBPS/fonts/${f}`, readFileSync(require.resolve(`@fontsource/${pkg}/files/${f}`)));
  for (const f of files) zip.file(`OEBPS/${f.href}`, xhtml(f.title, f.body));
  const navFiles = files.filter((f) => f.nav);
  zip.file('OEBPS/nav.xhtml', xhtml('Contents', `<nav epub:type="toc" id="toc"><h2 class="title">Contents</h2><ol>${navFiles.map((f) => `<li><a href="${f.href}">${esc(f.title)}</a></li>`).join('')}</ol></nav>`));
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:${id}</dc:identifier><dc:title>${esc(book.title)}</dc:title>${author ? `<dc:creator>${esc(author)}</dc:creator>` : ''}<dc:language>en</dc:language><meta property="dcterms:modified">${modified}</meta></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="book.css" media-type="text/css"/>${fonts.map(([f], i) => `<item id="font${i}" href="fonts/${f}" media-type="font/woff"/>`).join('')}${files.map((f) => `<item id="${f.id}" href="${f.href}" media-type="application/xhtml+xml"${f.body.includes('<svg') ? ' properties="svg"' : ''}/>`).join('')}</manifest>
<spine>${files.map((f) => `<itemref idref="${f.id}"/>`).join('')}</spine>
</package>`);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/epub+zip' });
}
