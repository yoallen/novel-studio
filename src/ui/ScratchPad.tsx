import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { AddToBrain } from './AddToBrain';

// The Scratch Pad: a lined page to think on, beside the manuscript and never in it. Dated entries, so it
// doubles as a writing journal. Select words to send them to the Story Brain. Nothing here counts as
// manuscript words or takes a status.

interface Entry { id: string; body: string; kind: 'note' | 'checkin'; created_at: string; version: number }
const when = (at: string) => new Date(at).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/\bAM\b/, 'a.m.').replace(/\bPM\b/, 'p.m.');

export function ScratchPad({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [lines, setLines] = useState(() => { try { return localStorage.getItem('pad-lines') !== 'off'; } catch { return true; } });
  const [adding, setAdding] = useState<{ text: string; at: { left: number; top: number } } | null>(null);
  const [error, setError] = useState('');
  const timers = useRef<Record<string, number>>({});
  const load = () => api.get(`/api/projects/${ctx.projectId}/pad`).then(setEntries).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { for (const t of Object.values(timers.current)) window.clearTimeout(t); }, []);

  async function newEntry() {
    const e = await api.post(`/api/projects/${ctx.projectId}/pad`, {});
    setEntries((xs) => [e as Entry, ...(xs ?? [])]);
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>(`[data-pad="${(e as Entry).id}"]`)?.focus(), 30);
  }
  function write(id: string, body: string) {
    setEntries((xs) => (xs ?? []).map((x) => (x.id === id ? { ...x, body } : x)));
    window.clearTimeout(timers.current[id]);
    timers.current[id] = window.setTimeout(() => { api.patch(`/api/pad/${id}`, { body }).catch((e) => setError(e.message)); }, 600);
  }
  async function remove(id: string) {
    await api.del(`/api/pad/${id}`);
    setEntries((xs) => (xs ?? []).filter((x) => x.id !== id));
  }
  function toggleLines() { const v = !lines; setLines(v); try { localStorage.setItem('pad-lines', v ? 'on' : 'off'); } catch { /* ignore */ } }
  function offer(e: React.SyntheticEvent<HTMLTextAreaElement>) {
    const t = e.currentTarget; const text = t.value.slice(t.selectionStart, t.selectionEnd).trim();
    if (!text) return;
    const r = t.getBoundingClientRect();
    setAdding({ text, at: { left: r.left, top: r.top + 40 } });
  }

  return (
    <div className="pad">
      <div className="pad-head">
        <h2>Scratch Pad</h2>
        <button className="btn link small" onClick={onClose}>Close</button>
      </div>
      <p className="small muted">A page to think on. It stays outside your manuscript, and nothing here counts as story words. Select words, then right-click, to add them to the Story Brain.</p>
      <div className="row pad-actions">
        <button className="btn small" onClick={(e) => { e.currentTarget.blur(); void newEntry(); }}>New Entry</button>
        <button className="btn link small" aria-pressed={!lines} onClick={toggleLines}>{lines ? 'Lines Off' : 'Lines On'}</button>
      </div>
      {error && <div className="notice error small" role="alert">{error}</div>}
      {entries && entries.length === 0 && <p className="small muted">Click <strong>New Entry</strong> to start a page dated today.</p>}
      {entries?.map((e) => (
        <section key={e.id} className={lines ? 'pad-entry lined' : 'pad-entry'} aria-label={`Entry from ${when(e.created_at)}`}>
          <div className="pad-date">{e.kind === 'checkin' ? 'How Did Today Feel?, ' : ''}{when(e.created_at)}</div>
          <textarea data-pad={e.id} value={e.body} placeholder="Think it through here." rows={Math.max(6, e.body.split('\n').length + 1)}
            onChange={(x) => write(e.id, x.target.value)} onContextMenu={(x) => { const t = x.currentTarget; if (t.selectionEnd > t.selectionStart) { x.preventDefault(); offer(x); } }}
            onKeyDown={(x) => { if (x.ctrlKey && x.shiftKey && x.key.toLowerCase() === 'a') { x.preventDefault(); offer(x); } }} />
          {!e.body.trim() && <button className="btn link small" onClick={() => void remove(e.id)}>Remove This Empty Entry</button>}
        </section>
      ))}
      {adding && <AddToBrain ctx={ctx} text={adding.text} at={adding.at} bornIn={null} onClose={() => setAdding(null)} />}
    </div>
  );
}
