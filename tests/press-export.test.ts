import { describe, it, expect, afterEach } from 'vitest';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Exporter } from '../src/core/io/exporter.js';
import { Press } from '../src/core/press.js';
import { toEmail, toMarkdown } from '../src/core/io/writers.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
const exporter = () => { const st = new Structure(env.store, env.brain, env.ms); return new Exporter(env.store, env.brain, env.ms, st, new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st))); };
const O = { sceneBreak: '* * *', sceneTitles: true, titlePage: false, manuscriptFormat: false, chapterOnNewPage: true };
const REQ = (x: object = {}) => ({ manuscript: true, sections: [], includePrivate: false, includeExamples: false, chapterHeading: 'title', options: {}, format: 'md', ...x }) as never;

describe('exporting a publication and a nonfiction book', () => {
  it('a piece prints its headline and dek; the email keeps the preview text, department and dek', async () => {
    env = freshStore();
    const pid = env.brain.createProject('The Port Ellery Packet', { kind: 'publication' }).id as string;
    const i = env.ms.addChapter(pid, 'October 2024') as any;
    const a = env.ms.addScene(i.id, { text: 'The boat was in the cove at first light.' }) as any;
    const press = new Press(env.store, env.ms);
    press.setPiece(a.id, { headline: 'The Boat That Came Home', dek: 'Someone tied it there.', department: 'Front Page' } as any);
    press.setIssue(i.id, { preview: 'Plus Harbor Notes and the ferry schedule.' });
    const md = String(toMarkdown(exporter().book(pid, REQ()), O));
    expect(md).toContain('The Boat That Came Home');
    expect(md).toContain('*Someone tied it there.*');
    const html = toEmail(exporter().book(pid, REQ({ format: 'email' })), O);
    expect(html).toContain('Plus Harbor Notes and the ferry schedule.');
    expect(html).toContain('Front Page');
    expect(html).toContain('Someone tied it there.');
    expect(html).toContain('max-width:600px');
    expect(html).not.toMatch(/<style|class=/);
    const file = await exporter().export(pid, REQ({ format: 'email', options: { titlePage: false } }));
    expect(String((file as any).filename)).toMatch(/\.html$/);
  });

  it('a nonfiction book ends chapters with reflection questions and the book with notes, bibliography and index; the proposal exports', async () => {
    env = freshStore();
    const pid = env.brain.createProject('Keeping the Light', { kind: 'nonfiction' }).id as string;
    const c1 = env.ms.addChapter(pid, 'Reading the Sea') as any;
    env.ms.addScene(c1.id, { text: 'The beam turns every seven seconds over Gull Point.' });
    const c2 = env.ms.addChapter(pid, 'Fog') as any;
    env.ms.addScene(c2.id, { text: 'Fog comes in from the Sound.' });
    const press = new Press(env.store, env.ms);
    press.setChapter(c1.id, { questions: ['What light do you keep?'], notes: [{ id: 'n1', phrase: 'every seven seconds', note: 'U.S. Light List, 2024.' }], summary: 'One day at the light.', promise: 'You will read the sea.' });
    press.setList(pid, 'bibliography', [{ entry: 'Hale, Cyrus. Tides of Port Ellery. 2019.' }, { entry: 'Atwood, Anne. Lamps. 2001.' }]);
    press.setList(pid, 'indexTerms', ['Gull Point', 'fog']);
    press.setList(pid, 'proposal', { overview: 'A keeper\'s year.', comps: [{ title: 'The Lighthouse Stevensons', author: 'Bella Bathurst', year: '1999', how: 'Like it, but a woman keeper.' }], sampleChapterId: c1.id });
    const book = exporter().book(pid, REQ());
    const md = String(toMarkdown(book, O));
    expect(md).toMatch(/Reflection Questions[\s\S]*What light do you keep\?/);
    expect(book.extras.map((e) => e.heading)).toEqual(['Notes', 'Bibliography', 'Index']);
    expect(md).toMatch(/Atwood[\s\S]*Hale/);
    expect(md).toContain('Gull Point, chapter 1');
    expect(md).toContain('fog, chapter 2');
    const prop = exporter().book(pid, REQ({ manuscript: false, sections: ['proposal'] }));
    expect(prop.extras.map((e) => e.heading)).toEqual(['Overview', 'Comparable Titles', 'Chapter Summaries', 'Sample Chapter']);
  });
});
