import { useCallback, useEffect, useState } from 'react';
import { V } from './vocab';
import { createPortal } from 'react-dom';
import { api } from './api';
import type { Ctx } from './App';

// Read It Back, reading As a Book: the chapter's pages side by side, turned like a book. The same 250-word pages and
// numbers as the Writing Room. It only reads; nothing here changes a word.
interface Line { text: string; kind: 'p' | 'cont' | 'break' | 'h' }
interface Pages { chapter: { id: string; number: number; title: string } | null; pages: { lines: Line[] }[]; chapterStart: number; totalPages: number; scenePage: number; prev: string | null; next: string | null }

export function BookReader({ ctx, sceneId, onClose }: { ctx: Ctx; sceneId: string; onClose: () => void }) {
  const [data, setData] = useState<Pages | null>(null);
  const [at, setAt] = useState(0);
  const [turning, setTurning] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (q: string, where: 'scene' | 'start' | 'end') => {
    try {
      const d: Pages = await api.get(`/api/projects/${ctx.projectId}/book-pages?${q}`);
      setData(d);
      const spreadOf = (i: number) => i - (i % 2);
      setAt(where === 'scene' ? spreadOf(d.scenePage) : where === 'end' ? spreadOf(Math.max(0, d.pages.length - 1)) : 0);
    } catch (e) { setError((e as Error).message); }
  }, [ctx.projectId]);
  useEffect(() => { void load(`scene=${encodeURIComponent(sceneId)}`, 'scene'); }, [load, sceneId]);
  const go = useCallback((d: number) => {
    if (!data) return;
    const n = at + d * 2;
    const flip = (f: () => void) => { setTurning(true); window.setTimeout(() => { f(); setTurning(false); }, 180); };
    if (n < 0) { if (data.prev) flip(() => void load(`chapter=${data.prev}`, 'end')); return; }
    if (n >= data.pages.length) { if (data.next) flip(() => void load(`chapter=${data.next}`, 'start')); return; }
    flip(() => setAt(n));
  }, [at, data, load]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [go, onClose]);
  const page = (i: number, side: 'left' | 'right') => {
    const p = data?.pages[i];
    const no = data ? data.chapterStart + i : 0;
    return (
      <div className={`book-page ${side}`}>
        {p && i === 0 && data?.chapter && <p className="book-chapter">{V().Chapter} {data.chapter.number}{data.chapter.title && !new RegExp(`^${V().chapter}\\s+\\d+$`, 'i').test(data.chapter.title) ? `: ${data.chapter.title}` : ''}</p>}
        <div className="book-text">
          {p ? p.lines.map((l, k) => <p key={k} className={`book-${l.kind}`}>{l.text}</p>) : null}
        </div>
        {p && <p className="book-folio">{no}</p>}
      </div>
    );
  };
  const left = data ? data.chapterStart + at : 0;
  const hasRight = !!data && at + 1 < data.pages.length;
  return createPortal(
    <div className="book-reader" role="dialog" aria-modal="true" aria-label="Read It Back">
      <div className="book-head">
        <h1>Read It Back</h1>
        <span className="book-sub">As a book: your pages side by side, turned like a book.</span>
        <span className="grow" />
        <nav aria-label="How to Read" className="book-how">
          <button className="btn link" onClick={onClose}>Down the Page</button>
          <span aria-current="page">As a Book</span>
        </nav>
      </div>
      {error && <p className="notice error">{error}</p>}
      {data && (data.pages.length && data.pages[0]!.lines.length ? (
        <div className={`book-spread${turning ? ' turning' : ''}`}>
          {page(at, 'left')}
          {page(at + 1, 'right')}
        </div>
      ) : <p className="muted">This chapter has no words yet. Write a little, and it will read like a book here.</p>)}
      {data && (
        <div className="book-controls">
          <button className="btn" onClick={() => go(-1)} disabled={at === 0 && !data.prev}>Turn Back</button>
          <span>{V().Chapter} {data.chapter?.number ?? ''}, {hasRight ? `pages ${left} and ${left + 1}` : `page ${left}`} of {data.totalPages}</span>
          <button className="btn" onClick={() => go(1)} disabled={at + 2 >= data.pages.length && !data.next}>Turn the Page</button>
        </div>
      )}
      <p className="small muted book-hint">The arrow keys turn pages too, and Escape closes the book. The same 250-word pages and numbers as the Writing Room.</p>
    </div>,
    document.body,
  );
}
