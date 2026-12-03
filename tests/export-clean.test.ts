// Every file a writer exports is hers alone (Yolanda, 2026-12-03): nothing inside it, seen or hidden, names AI,
// the Sounding Board, or the program, even when she has accepted the Sounding Board's suggestions. The file's
// properties name only the writer.
import { describe, it, expect, afterEach } from 'vitest';
import JSZip from 'jszip';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Exporter } from '../src/core/io/exporter.js';
import { inflateSync } from 'node:zlib';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
const TELLS = /sounding board|claude|anthropic|story canon|mosaic (&|&amp;|and) ink|openai|chatgpt|gpt-|c2pa|trainedalgorithmicmedia|ai[- ]generated|artificial intelligence|pdfkit/i;

async function contents(format: string, data: Buffer): Promise<string> {
  if (['docx', 'odt', 'epub'].includes(format)) {
    const zip = await JSZip.loadAsync(data);
    const parts = await Promise.all(Object.values(zip.files).filter((f) => !f.dir && !/\.(woff2?|ttf|otf|png|jpe?g)$/i.test(f.name)).map(async (f) => `${f.name}\n${await f.async('string')}`));
    return parts.join('\n');
  }
  if (format === 'pdf') {
    // The PDF's words live in compressed streams; open each one, and keep the rest as it is.
    const raw = data.toString('latin1');
    const streams = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => { try { return inflateSync(Buffer.from(m[1]!, 'latin1')).toString('latin1'); } catch { return ''; } });
    return raw + streams.join('\n');
  }
  return data.toString('utf8');
}

describe('exports carry nothing that points to AI or the program', () => {
  it('in every format, for the manuscript and the planning documents', async () => {
    env = freshStore();
    const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    const ex = new Exporter(env.store, env.brain, env.ms, st, ct);
    const c = env.ms.addChapter(pid);
    env.ms.addScene(c.id as string, { title: 'The counter', text: 'The rain had found the lamp room again. Marisol counted the drips.' });
    const ch = env.brain.createElement(pid, { kind: 'character', title: 'Marisol Vega' }).id as string;
    env.brain.addStatement({ elementId: ch, field: 'occupation', value: 'Keeps the light', status: 'established', speaker: { kind: 'author' } });
    const p = env.brain.propose(pid, { origin: 'Sounding Board', kind: 'statement', target: { elementId: ch, field: 'beliefs' }, after: { value: 'The light is the only promise she keeps.' }, rationale: 'From a conversation with the Sounding Board.' });
    env.brain.acceptProposal(p.id as string);
    for (const format of ['docx', 'rtf', 'odt', 'pdf', 'epub', 'html', 'md', 'txt'] as const) {
      for (const [manuscript, sections] of [[true, []], [false, ['characters', 'all_records']]] as const) {
        const r = await ex.export(pid, { format, manuscript, sections: [...sections], includePrivate: true, includeExamples: true, chapterHeading: 'number_title', options: { titlePage: true } });
        const text = await contents(format, r.data as Buffer);
        const hit = TELLS.exec(text);
        expect(hit ? `${format}${manuscript ? '' : ' planning'}: "${text.slice(Math.max(0, hit.index - 60), hit.index + 40)}"` : null).toBeNull();
        if (!manuscript && format === 'txt') expect(text).toContain('The light is the only promise she keeps.');
        if (manuscript && format !== 'pdf') expect(text).toContain('Marisol counted the drips');
      }
    }
  });
});

describe('clean text', () => {
  it('removes invisible characters and odd spaces, and keeps her own punctuation and non-breaking spaces', async () => {
    const { cleanText } = await import('../src/core/cleantext.js');
    expect(cleanText('The​ rain fell.﻿ Mr. Hale—quietly…')).toBe('The rain fell. Mr. Hale—quietly…');
  });
  it('cleans what leaves in an export', async () => {
    env = freshStore();
    const pid = env.brain.createProject('Clean').id as string;
    const st = new Structure(env.store, env.brain, env.ms);
    const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
    const ex = new Exporter(env.store, env.brain, env.ms, st, ct);
    const c = env.ms.addChapter(pid);
    env.ms.addScene(c.id as string, { title: 'One', text: 'The​ rain fell.' });
    const r = await ex.export(pid, { format: 'txt', manuscript: true, sections: [], includePrivate: false, includeExamples: false, chapterHeading: 'number_title', options: {} });
    const t = (r.data as Buffer).toString('utf8');
    expect(t).toContain('The rain fell.');
    expect(/[​ ]/.test(t)).toBe(false);
  });
});
