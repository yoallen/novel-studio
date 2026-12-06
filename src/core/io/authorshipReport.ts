// The Authorship Record as a PDF she can choose to send: the summary, the timeline, pasted and brought-in
// words with where they came from, how each scene grew, and what the Sounding Board did. Never her words.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AuthorshipRecord } from '../authorship.js';
/** Clock times always with a.m. or p.m. (hers). */
const clockTime = (d: Date) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'a.m.' : 'p.m.'}`;

const require = createRequire(import.meta.url);
const font = (file: string) => readFileSync(require.resolve(`@fontsource/literata/files/${file}`));
const n = (x: number) => x.toLocaleString('en-US');
const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const shortDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const KIND = { paste: 'Pasted', import: 'Imported', made: 'Brought in with a new scene' } as const;

export async function authorshipPdf(r: AuthorshipRecord, opts: { showBoard: boolean; now?: Date }): Promise<Buffer> {
  const PDFDocument = (await import('pdfkit')).default;
  const by = r.byline ? `${r.author || 'The author'}, writing as ${r.byline}` : r.author;
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: 72, bottom: 72, left: 72, right: 72 }, bufferPages: true, info: { Title: `The Authorship Record: ${r.title}`, Author: r.author, Creator: r.author, Producer: r.author } });
  doc.registerFont('R', font('literata-latin-400-normal.woff'));
  doc.registerFont('I', font('literata-latin-400-italic.woff'));
  doc.registerFont('B', font('literata-latin-700-normal.woff'));
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<void>((res) => doc.on('end', () => res()));
  const W = doc.page.width - 144;
  const ink = '#1a1a1a', quiet = '#4a4352', heading = '#522875', edge = '#cfc5db';
  const h2 = (t: string) => { if (doc.y > doc.page.height - 230) doc.addPage(); doc.moveDown(1.1); doc.font('B').fontSize(14).fillColor(heading).text(t, 72); doc.moveDown(0.35); doc.fillColor(ink); };
  const para = (t: string, o: { font?: string; size?: number; color?: string } = {}) => { doc.font(o.font ?? 'R').fontSize(o.size ?? 11).fillColor(o.color ?? ink).text(t, 72, undefined, { width: W, lineGap: 3 }); doc.moveDown(0.3); };
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const rows = (cols: number[], head: string[] | null, body: string[][]) => {
    // Each row is measured first, so a row never splits across a page.
    const line = (cells: string[], f: string, color: string) => {
      doc.font(f).fontSize(10);
      const h = Math.max(...cells.map((c, i) => doc.heightOfString(c || ' ', { width: cols[i]! - 10 })));
      if (doc.y + h > bottom()) doc.addPage();
      const y = doc.y; let x = 72;
      cells.forEach((c, i) => { doc.font(f).fontSize(10).fillColor(color).text(c, x, y, { width: cols[i]! - 10 }); x += cols[i]!; });
      doc.y = y + h + 6;
    };
    // The headings stay with the first row.
    if (head && body[0]) {
      doc.font('R').fontSize(10);
      const first = Math.max(...body[0].map((c, i) => doc.heightOfString(c || ' ', { width: cols[i]! - 10 })));
      if (doc.y + first + 40 > bottom()) doc.addPage();
    }
    if (head) { line(head, 'B', quiet); doc.moveTo(72, doc.y - 3).lineTo(72 + W, doc.y - 3).strokeColor(edge).lineWidth(0.6).stroke(); }
    for (const b of body) line(b, 'R', ink);
  };

  const now = opts.now ?? new Date();
  doc.font('B').fontSize(22).fillColor(heading).text('The Authorship Record', 72, 72, { width: W });
  doc.moveDown(0.2);
  doc.font('I').fontSize(15).fillColor(ink).text(r.title, { width: W });
  if (by) doc.font('R').fontSize(12).fillColor(quiet).text(by, { width: W });
  doc.moveDown(0.4);
  doc.font('R').fontSize(10).fillColor(quiet).text(`Made ${now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}, ${clockTime(now)}, from the saved versions of every scene. This report holds counts, dates and titles. It holds none of the book's words.`, { width: W, lineGap: 2 });

  h2('Summary');
  const span = r.firstDay && r.lastDay ? ` between ${longDay(r.firstDay)} and ${longDay(r.lastDay)}` : '';
  rows([200, W - 200], null, [
    ['Words written by the author', `${n(r.yours)}${r.claimed ? ` (${n(r.typed)} typed, and ${n(r.claimed)} pasted or imported that the author marked as the author's own earlier work)` : ''}`],
    ['Words pasted or brought in, not claimed', n(r.brought)],
    ['Days of writing', `${n(r.days)}${span}`],
    ['Scenes, with their saved versions', `${n(r.scenes.filter((s) => !s.deleted).length)} scenes, ${n(r.scenes.reduce((a, s) => a + s.versions, 0))} saved versions`],
    ...(opts.showBoard ? [['The Sounding Board', r.board.conversations ? `${n(r.board.conversations)} conversations: the author asked ${n(r.board.asked)} times and it answered ${n(r.board.answered)} times. It has no way to write in the book; anything it said reaches the pages only if the author pastes it, and then it is counted above as pasted.` : 'Not used for this book. It has no way to write in the book.']] : []),
  ]);

  h2('How These Numbers Are Made');
  para(`Each time the author writes, the program saves a version of the scene. Typed words are the change between versions, less any words cut, so the count is what remains on the page. Words that arrive by pasting or by importing a file are kept apart and listed below with where they came from. The author may mark a piece as the author's own earlier work, such as notes or an earlier draft, and it then counts as the author's writing on the day it came in. Changes from an editor's marked-up file are not counted as anyone's writing.`, { size: 10.5 });

  if (r.pieces.length) {
    h2('Pasted and Brought-In Words');
    rows([118, 130, 52, W - 300], ['Date', 'Scene', 'Words', 'How It Came In'], r.pieces.map((p) => [
      `${shortDay(p.day)}, ${clockTime(new Date(p.at))}`, p.sceneTitle, n(p.words),
      [KIND[p.kind] + (p.from ? ` from "${p.from}"` : ''), p.note ? `Where it came from: ${p.note}` : '', p.mine ? 'Marked as the author\'s own work' : ''].filter(Boolean).join('. ') + '.',
    ]));
  }
  if (r.editors.length) {
    h2("An Editor's Changes");
    rows([140, 180, W - 320], ['Date', 'Scene', 'From the File'], r.editors.map((e) => [`${shortDay(e.day)}, ${clockTime(new Date(e.at))}`, e.sceneTitle, e.from]));
  }

  h2('Words Typed, Day by Day');
  if (!r.daily.length) para('No writing days yet.', { color: quiet });
  else rows([200, 120], ['Day', 'Words'], r.daily.map((d) => [longDay(d.day), n(d.words)]));

  h2('How Each Scene Grew');
  rows([200, 70, 90, W - 360], ['Scene', 'Versions', 'First Saved', 'Last Saved'], r.scenes.map((s) => [s.title + (s.deleted ? ' (deleted)' : ''), n(s.versions), shortDay(s.first.slice(0, 10)), shortDay(s.last.slice(0, 10))]));

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // the footer sits below the text area; without this the writer would start a new page
    doc.font('R').fontSize(9).fillColor(quiet).text(`The Authorship Record: ${r.title}. Page ${i + 1} of ${range.count}.`, 72, doc.page.height - 50, { width: W, align: 'center', lineBreak: false });
  }
  doc.end();
  await done;
  return Buffer.concat(chunks);
}
