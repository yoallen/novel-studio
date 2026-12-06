import { AboutButton } from './About';
import { V } from './vocab';
import { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import { HAS_AI } from '../edition';
import { forEdition } from '../editionText';
import { LESSONS, ROOM_NAMES, inWords } from './lessons';
import { openLesson } from './HowTo';

// Help: the whole User's Guide, inside the program. Every "Learn more" in Story Canon opens the
// right section here, so the answer to "what is this for?" is always one click away.

const files = import.meta.glob('./guide/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const decode = (s: string) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const slug = (s: string) => decode(s.replace(/<[^>]+>/g, '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

interface Chapter { id: string; title: string; md: string; heads: { level: number; text: string; id: string }[] }

// Mosaic & Ink has no collaborator, so its guide has no chapter about it, and every chapter is read for its edition.
export const CHAPTERS: Chapter[] = Object.keys(files).sort().filter((path) => HAS_AI || !/09-collaborator\.md$/.test(path)).map((path) => {
  const md = forEdition(files[path]!);
  const id = path.replace(/^.*\/\d+-/, '').replace(/\.md$/, '');
  const heads = [...md.matchAll(/^(#{1,4}) (.+)$/gm)].map((m) => ({ level: m[1]!.length, text: m[2]!.replace(/[*_`]/g, ''), id: slug(m[2]!) }));
  return { id, title: heads[0]?.text ?? id, md, heads };
});

/** Where a heading id lives: its chapter. Heading ids are unique across the guide. */
function chapterOf(anchor: string) { return CHAPTERS.find((c) => c.id === anchor || c.heads.some((h) => h.id === anchor)) ?? CHAPTERS[0]!; }

function render(md: string) {
  const r = new marked.Renderer();
  r.heading = ({ tokens, depth }) => { const text = marked.Parser.parseInline(tokens); return `<h${depth} id="${slug(text)}" tabindex="-1">${text}</h${depth}>`; };
  // Links inside the guide to "#some-heading" stay inside Help.
  return marked.parse(md, { renderer: r, async: false }) as string;
}

// Plain words: a question typed the way a writer would say it ("how do I get back a scene I deleted") finds
// sections that hold most of its words, and the jobs in Common Things You Can Do Here that match. No AI.
const STOP = new Set('a an the and or but of to in on at for with from by is are was were be been it its this that these those i me my we you your how do does did can could should would what where which who why when there here into out up about as if so not no any some get got make want need'.split(' '));
const SAME: Record<string, string[]> = {
  delete: ['remove', 'deleted', 'bring back', 'restore'], deleted: ['restore', 'bring back', 'remove'], undo: ['bring back', 'restore', 'earlier version'], lost: ['bring back', 'restore', 'backup'],
  rename: ['rename', 'name'], move: ['drag', 'move'], reorder: ['drag', 'move'], print: ['export', 'pdf', 'book design'], publish: ['export', 'book design', 'epub'],
  spell: ['spelling'], spelling: ['spell'], synonym: ['thesaurus'], word: ['dictionary', 'thesaurus'], meaning: ['dictionary'], web: ['research'], internet: ['research'], google: ['research', 'search engine'],
  picture: ['mood board'], photo: ['mood board'], image: ['mood board'], nickname: ['also called'], todo: ['task'], reminder: ['task', 'remind me'], notes: ['scratch pad', 'capture'], journal: ['scratch pad'],
  listen: ['read it back', 'read aloud'], newsletter: ['publication', 'issue', 'email'], email: ['email newsletter'], facts: ['fact-check'], proposal: ['book proposal'], headline: ['article card'], hear: ['read it back', 'read aloud'], voice: ['read aloud'], goal: ['goals'], count: ['word count'], stuck: ['what if', 'remind me'],
};
export function plainWords(q: string): string[] {
  const ws = q.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set(ws)];
}
const has = (text: string, w: string) => text.includes(w) || (SAME[w] ?? []).some((x) => text.includes(x)) || (w.endsWith('s') && text.includes(w.slice(0, -1)));
/** The jobs that match a plain-words question, best first. */
export function jobsFor(q: string) {
  const ws = plainWords(q); if (!ws.length) return [];
  return LESSONS.filter((l) => !l.kinds || l.kinds.includes(V().kind)).map((x) => inWords(x, V().kind)).map((l) => { const t = `${l.job} ${l.why} ${l.steps.join(' ')}`.toLowerCase(); return { l, n: ws.filter((w) => has(t, w)).length + ws.filter((w) => has(l.job.toLowerCase(), w)).length }; })
    .filter((x) => x.n >= Math.max(1, Math.ceil(ws.length / 2))).sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.l);
}

export function Help({ anchor, onClose, jobs = false }: { anchor: string | null; onClose?: () => void; jobs?: boolean }) {
  const [at, setAt] = useState<string>(anchor || CHAPTERS[0]?.id || '');
  const [q, setQ] = useState('');
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { if (anchor) setAt(anchor); }, [anchor]);
  const chapter = chapterOf(at);
  const html = useMemo(() => render(chapter.md), [chapter]);
  useEffect(() => {
    const el = at && at !== chapter.id ? body.current?.querySelector<HTMLElement>(`#${CSS.escape(at)}`) : null;
    if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); el.classList.add('found'); window.setTimeout(() => el.classList.remove('found'), 2500); }
    else body.current?.scrollTo({ top: 0 });
  }, [at, chapter]);
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const out: { chapter: Chapter; id: string; title: string; snippet: string }[] = [];
    for (const c of CHAPTERS) {
      const parts = c.md.split(/^(?=#{1,3} )/m);
      for (const p of parts) {
        const i = p.toLowerCase().indexOf(t);
        if (i < 0) continue;
        const head = p.match(/^#{1,3} (.+)$/m)?.[1] ?? c.title;
        out.push({ chapter: c, id: slug(head), title: head.replace(/[*_`]/g, ''), snippet: p.slice(Math.max(0, i - 60), i + 90).replace(/[#*_`>|]/g, ' ').replace(/-{3,}/g, ' ').replace(/\s+/g, ' ') });
      }
    }
    if (out.length) return out.slice(0, 40);
    // Nothing says it word for word: find the sections that hold most of the words in the question.
    const ws = plainWords(q); if (ws.length < 2) return out;
    const scored: { chapter: Chapter; id: string; title: string; snippet: string; n: number }[] = [];
    for (const c of CHAPTERS) {
      for (const p of c.md.split(/^(?=#{1,3} )/m)) {
        const low = p.toLowerCase(); const n = ws.filter((w) => has(low, w)).length;
        if (n < Math.ceil(ws.length * 0.6)) continue;
        const head = p.match(/^#{1,3} (.+)$/m)?.[1] ?? c.title;
        const first = ws.map((w) => low.indexOf(w)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
        scored.push({ chapter: c, id: slug(head), title: head.replace(/[*_`]/g, ''), snippet: p.slice(Math.max(0, first - 60), first + 90).replace(/[#*_`>|]/g, ' ').replace(/-{3,}/g, ' ').replace(/\s+/g, ' '), n: n + (ws.filter((w) => has(head.toLowerCase(), w)).length * 2) });
      }
    }
    return scored.sort((a, b) => b.n - a.n).slice(0, 15);
  }, [q]);
  const found = useMemo(() => (jobs && q.trim().length >= 3 ? jobsFor(q) : []), [q, jobs]);
  function onClick(e: React.MouseEvent) {
    const a = (e.target as HTMLElement).closest('a');
    const href = a?.getAttribute('href') ?? '';
    if (href.startsWith('#')) { e.preventDefault(); setAt(href.slice(1)); }
  }
  return (
    <div className="help">
      <nav className="help-toc" aria-label="Guide Chapters">
        <p className="help-about"><AboutButton /></p>
        <label className="field" style={{ margin: '0 0 0.75rem' }}><span>Search the Guide</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: beat, sprint, decided" /></label>
        {q.trim().length >= 2 ? (
          <ul className="help-hits">
            {found.length > 0 && <li className="help-looking"><p className="help-looking-head">Looking for This?</p>
              <ul>{found.map((l) => <li key={l.key}><button className="btn link small" onClick={() => openLesson(l.key)}>{l.job}</button><span className="faint small"> in {ROOM_NAMES[l.room]}</span></li>)}</ul></li>}
            {hits.length === 0 && found.length === 0 && <li className="muted small">Nothing in the guide matches "{q}". Try fewer words, or another word for it.</li>}
            {hits.map((h, i) => <li key={i}><button className="btn link small" onClick={() => { setAt(h.id); }}>{h.title}</button><span className="faint small"> in {h.chapter.title}</span><p className="small muted">…{h.snippet}…</p></li>)}
          </ul>
        ) : (
          <ol className="help-chapters">
            {CHAPTERS.map((c) => (
              <li key={c.id}>
                <button className="btn link" aria-current={c === chapter ? 'page' : undefined} onClick={() => setAt(c.id)}>{c.title}</button>
                {c === chapter && c.heads.filter((h) => h.level === 2).length > 0 && (
                  <ul>{c.heads.filter((h) => h.level === 2).map((h) => <li key={h.id}><button className="btn link small" onClick={() => setAt(h.id)}>{h.text}</button></li>)}</ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </nav>
      <article className="help-body prose-help" ref={body} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
      {onClose && <button className="btn small help-close" onClick={onClose}>Close Help</button>}
    </div>
  );
}

/** "Learn more" anywhere in the program: opens Help at the right section. */
export function LearnMore({ to, children = 'Learn More' }: { to: string; children?: React.ReactNode }) {
  return <button type="button" className="btn link small learn-more" onClick={() => window.dispatchEvent(new CustomEvent('ns-help', { detail: to }))}>{children}</button>;
}
