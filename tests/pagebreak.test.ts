import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { docToBlocks, blocksToDoc } from '../src/core/io/blocks.js';
import { toDocx, toRtf, toHtml, toPdf, toText, type Book } from '../src/core/io/writers.js';

const O = { sceneBreak: '* * *', sceneTitles: false, titlePage: false, manuscriptFormat: false, chapterOnNewPage: true };
const book = (): Book => ({ title: 'The Keeper of Gull Point', author: 'A. Writer', extras: [], chapters: [{ number: 1, title: '', heading: 'Chapter 1', scenes: [{ title: '', blocks: [
  { type: 'p', runs: [{ text: 'Marisol closed the logbook.' }] }, { type: 'break', page: true }, { type: 'p', runs: [{ text: 'The harbor ledger was older.' }] },
] }] }] });

describe('Start a New Page Here', () => {
  it('lives in the editor as its own block and comes back the same', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One.' }] }, { type: 'pageBreak' }, { type: 'paragraph', content: [{ type: 'text', text: 'Two.' }] }] };
    const blocks = docToBlocks(doc);
    expect(blocks[1]).toEqual({ type: 'break', page: true });
    expect((blocksToDoc(blocks).content as any[])[1]).toEqual({ type: 'pageBreak' });
  });
  it('is kept in every export as a real page break, never a scene break', async () => {
    const xml = await (await JSZip.loadAsync(await toDocx(book(), O))).file('word/document.xml')!.async('string');
    expect(xml).toContain('w:type="page"');
    expect(xml).not.toContain('* * *');
    expect(toRtf(book(), O)).toContain('\\page');
    expect(toHtml(book(), O)).toContain('break-after:page');
    expect(toText(book(), O)).not.toContain('* * *');
    const one = await toPdf({ ...book(), chapters: [{ ...book().chapters[0]!, scenes: [{ title: '', blocks: [{ type: 'p', runs: [{ text: 'Only.' }] }] }] }] }, O);
    const two = await toPdf(book(), O);
    const pages = (b: Buffer) => (b.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
    expect(pages(two)).toBe(pages(one) + 1);
  });
});
