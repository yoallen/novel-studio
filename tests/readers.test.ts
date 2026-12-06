import { describe, it, expect, afterEach } from 'vitest';
import JSZip from 'jszip';
import { freshStore } from './helpers.js';
import { Readers } from '../src/core/readers.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());

/** A beta reader's Word file: scenes marked as the program marks them, with the reader's comments on passages. */
async function readerCopy(scenes: { id: string; paras: { text: string; comment?: string }[] }[], author: string) {
  let n = 0; const comments: string[] = [];
  const body = scenes.map((s) => s.paras.map((p, i) => {
    const mark = i === 0 ? `<w:bookmarkStart w:id="${100 + n}" w:name="sc_${s.id}"/>` : '';
    if (!p.comment) return `<w:p>${mark}<w:r><w:t>${p.text}</w:t></w:r></w:p>`;
    const id = n++; comments.push(`<w:comment w:id="${id}" w:author="${author}"><w:p><w:r><w:t>${p.comment}</w:t></w:r></w:p></w:comment>`);
    return `<w:p>${mark}<w:commentRangeStart w:id="${id}"/><w:r><w:t>${p.text}</w:t></w:r><w:commentRangeEnd w:id="${id}"/><w:r><w:commentReference w:id="${id}"/></w:r></w:p>`;
  }).join('') + `<w:p><w:bookmarkStart w:id="${900 + n}" w:name="se_${s.id}"/></w:p>`).join('');
  const zip = new JSZip();
  zip.file('word/document.xml', `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${body}</w:body></w:document>`);
  zip.file('word/comments.xml', `<?xml version="1.0"?><w:comments xmlns:w="w">${comments.join('')}</w:comments>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('The Beta Reader Inbox', () => {
  it('files each comment on its scene, by reader, and never twice', async () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const ch = env.ms.addChapter(pid, 'Fog Week');
    const a = env.ms.addScene(ch.id as string, { title: 'The Stair', text: 'The lighthouse had not been lit.' });
    const b = env.ms.addScene(ch.id as string, { title: 'Supper', text: 'Marisol set the table.' });
    const r = new Readers(env.store, env.ms);
    const fileA = await readerCopy([{ id: a.id as string, paras: [{ text: 'The lighthouse had not been lit.', comment: 'I got lost here: whose lighthouse?' }] }, { id: b.id as string, paras: [{ text: 'Marisol set the table.', comment: 'Loved this.' }] }], 'Dana');
    expect(await r.read(pid, { name: 'Dana.docx', data: fileA })).toMatchObject({ added: 2, readers: ['Dana'], scenes: 2 });
    expect((await r.read(pid, { name: 'Dana.docx', data: fileA })).again).toBe(2);
    const fileB = await readerCopy([{ id: a.id as string, paras: [{ text: 'The lighthouse had not been lit.', comment: 'Confused.' }] }], 'Author');
    expect((await r.read(pid, { name: 'Sam reads.docx', data: fileB })).readers).toEqual(['Sam reads']); // a generic author name gives way to the file's
    const box = r.inbox(pid);
    expect(box.scenes.map((s) => [s.title, s.readers.length])).toEqual([['The Stair', 2], ['Supper', 1]]);
    expect(box.scenes[0]!.notes[0]!.quote).toBe('The lighthouse had not been lit.');
    expect(r.onScene(a.id as string).readers).toEqual(['Dana', 'Sam reads']);
    r.setState(box.scenes[0]!.notes[0]!.id as string, 'done');
    expect(r.onScene(a.id as string).readers).toEqual(['Sam reads']);
    expect(r.inbox(pid).open).toBe(2);
  });

  it('says plainly when a file cannot be read for notes', async () => {
    env = freshStore();
    const pid = env.brain.createProject('T').id as string;
    const r = new Readers(env.store, env.ms);
    await expect(r.read(pid, { name: 'notes.txt', data: Buffer.from('x') })).rejects.toThrow(/Word file/);
    const none = await readerCopy([{ id: 'x', paras: [{ text: 'Hi' }] }], 'Dana');
    await expect(r.read(pid, { name: 'a.docx', data: none })).rejects.toThrow(/no comments/);
  });
});
