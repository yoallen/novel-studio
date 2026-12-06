import { V } from './vocab';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api';
import type { Ctx } from './App';
import { BRAND } from '../brand';
import { clockTime } from './clock';

// The Wall Display: a few big numbers, set to be read from across the room, in pages that turn on their own.
// Counts and titles only; none of her words are shown.
interface Wall { title: string; today: number; yesterday: number; streak: number; inInk: number; bookWords: number; targetWords: number | null; push: { name: string | null; words: number | null } | null; pushTotal: number; daysLeft: number; pushStatus: string; next: string | null }
const TURN_MS = 20_000;
const n = (x: number) => x.toLocaleString('en-US');

export function WallDisplay({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const [w, setW] = useState<Wall | null>(null);
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(new Date());
  const load = useCallback(() => {
    let tz: string | undefined; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* fine */ }
    api.get(`/api/projects/${ctx.projectId}/wall${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`).then(setW).catch(() => {});
  }, [ctx.projectId]);
  useEffect(() => { load(); const t = window.setInterval(() => { load(); setNow(new Date()); }, 60_000); return () => window.clearInterval(t); }, [load]);
  const pages = w ? buildPages(w) : [];
  useEffect(() => {
    if (pages.length < 2) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setInterval(() => setPage((p) => (p + 1) % pages.length), reduce ? TURN_MS * 2 : TURN_MS);
    return () => window.clearInterval(t);
  }, [pages.length]);
  useEffect(() => {
    const el = document.documentElement;
    try { void el.requestFullscreen?.().catch(() => {}); } catch { /* a window that cannot go full screen still works */ }
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setPage((p) => p + 1);
      else if (e.key === 'ArrowLeft') setPage((p) => p - 1);
    };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); try { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); } catch { /* fine */ } };
  }, [onClose]);
  const at = pages.length ? ((page % pages.length) + pages.length) % pages.length : 0;
  const p = pages[at];
  const date = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return createPortal(
    <div className="wall" role="dialog" aria-modal="true" aria-label="The Wall Display" onClick={() => setPage((x) => x + 1)}>
      <div className="wall-head">
        <p className="wall-brand">{BRAND.name}</p>
        <span className="grow" />
        <p className="wall-time">{date}, {clockTime(now)}</p>
      </div>
      <h1 className="wall-title">{w?.title ?? ''}</h1>
      {p && (
        <div className="wall-page" key={at}>
          {p.numbers && <div className="wall-numbers">{p.numbers.map((x) => <div key={x.label}><p className="wall-n" style={x.color ? { color: x.color } : undefined}>{x.value}</p><p className="wall-label">{x.label}</p></div>)}</div>}
          {p.line && <p className="wall-line">{p.line}</p>}
        </div>
      )}
      <div className="grow" />
      <div className="wall-foot">
        {w?.next && <p className="wall-next">Next: <span>{w.next}</span></p>}
        <span className="grow" />
        {pages.length > 1 && <div className="wall-dots" aria-label={`Page ${at + 1} of ${pages.length} on the wall`}>{pages.map((_, i) => <span key={i} data-on={i === at ? 'yes' : undefined} />)}</div>}
      </div>
      <button className="btn wall-close" onClick={(e) => { e.stopPropagation(); onClose(); }}>Leave the Wall Display</button>
    </div>,
    document.body,
  );
}

function buildPages(w: Wall) {
  const pages: { numbers?: { value: string; label: string; color?: string }[]; line?: string }[] = [];
  pages.push({ numbers: [
    w.today > 0 ? { value: n(w.today), label: 'words today' } : { value: n(w.yesterday), label: 'words yesterday' },
    { value: n(w.inInk), label: w.inInk === 1 ? 'decision in ink' : 'decisions in ink', color: 'var(--st-decided)' },
    { value: n(w.streak), label: w.streak === 1 ? 'day in a row' : 'days in a row', color: 'var(--jewel-emerald)' },
  ] });
  const pub = V().kind === 'publication';
  const book: { value: string; label: string; color?: string }[] = [{ value: n(w.bookWords), label: pub ? 'words in every issue' : 'words in the book' }];
  if (w.targetWords && !pub) book.push({ value: `${Math.min(100, Math.round((w.bookWords / w.targetWords) * 100))}%`, label: `of ${n(w.targetWords)}`, color: 'var(--struct)' });
  pages.push({ numbers: book });
  if (w.push && w.push.words && w.pushStatus === 'running') {
    pages.push({ numbers: [
      { value: n(w.pushTotal), label: `of ${n(w.push.words)}${w.push.name ? ` for ${w.push.name}` : ''}` },
      { value: n(w.daysLeft), label: w.daysLeft === 1 ? 'day left' : 'days left', color: 'var(--yours-text)' },
    ] });
  }
  return pages;
}
