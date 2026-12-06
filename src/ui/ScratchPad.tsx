import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { AddToBrain } from './AddToBrain';
import { capture } from './brainAdd';

// The Scratch Pad: a lined page to think on, beside the manuscript and never in it. Dated entries, so it
// doubles as a writing journal. Select words to make them a task, give them a label, or send them to the
// Story Brain. Nothing here counts as manuscript words or takes a status.

interface Entry { id: string; body: string; kind: 'note' | 'checkin'; created_at: string; version: number }
export interface PadMark { id: string; entry_id: string | null; kind: 'task' | 'label'; text: string; label: string; due: string | null; done_at: string | null; created_at: string }
const when = (at: string) => new Date(at).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/\bAM\b/, 'a.m.').replace(/\bPM\b/, 'p.m.');
/** A due date in words: Thursday, December 10. */
export const dueWords = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const shortDay = (at: string) => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

type Pick = { text: string; entryId: string; at: { left: number; top: number } };

export function ScratchPad({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [marks, setMarks] = useState<PadMark[]>([]);
  const [tab, setTab] = useState<'pad' | 'tasks' | 'labels'>('pad');
  // This book's pad, or My Pad for Every Book: the writer's own pad, for thinking that belongs to no one novel.
  const [which, setWhich] = useState<'book' | 'mine'>(() => { try { return localStorage.getItem('pad-which') === 'mine' ? 'mine' : 'book'; } catch { return 'book'; } });
  const base = which === 'mine' ? '/api/pad/library' : `/api/projects/${ctx.projectId}/pad`;
  const one = (id: string) => (which === 'mine' ? `/api/pad/library/${id}` : `/api/pad/${id}`);
  const [lines, setLines] = useState(() => { try { return localStorage.getItem('pad-lines') !== 'off'; } catch { return true; } });
  const [pick, setPick] = useState<Pick | null>(null);
  const [adding, setAdding] = useState<{ text: string; at: { left: number; top: number } } | null>(null);
  const [error, setError] = useState('');
  const timers = useRef<Record<string, number>>({});
  const load = () => api.get(base).then(setEntries).catch((e) => setError(e.message));
  const loadMarks = () => api.get(`/api/projects/${ctx.projectId}/pad/marks`).then(setMarks).catch(() => {});
  useEffect(() => { setEntries(null); void load(); void loadMarks(); }, [ctx.projectId, which]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (w: 'book' | 'mine') => { setWhich(w); setTab('pad'); try { localStorage.setItem('pad-which', w); } catch { /* fine */ } };
  useEffect(() => () => { for (const t of Object.values(timers.current)) window.clearTimeout(t); }, []);

  async function newEntry() {
    const e = await api.post(base, {});
    setEntries((xs) => [e as Entry, ...(xs ?? [])]);
    setTab('pad');
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>(`[data-pad="${(e as Entry).id}"]`)?.focus(), 30);
  }
  function write(id: string, body: string) {
    setEntries((xs) => (xs ?? []).map((x) => (x.id === id ? { ...x, body } : x)));
    window.clearTimeout(timers.current[id]);
    timers.current[id] = window.setTimeout(() => { api.patch(one(id), { body }).catch((e) => setError(e.message)); }, 600);
  }
  async function remove(id: string) {
    await api.del(one(id));
    setEntries((xs) => (xs ?? []).filter((x) => x.id !== id));
  }
  function toggleLines() { const v = !lines; setLines(v); try { localStorage.setItem('pad-lines', v ? 'on' : 'off'); } catch { /* ignore */ } }
  function offer(e: React.SyntheticEvent<HTMLTextAreaElement>, entryId: string) {
    const t = e.currentTarget; const text = t.value.slice(t.selectionStart, t.selectionEnd).trim();
    if (!text) return;
    const r = t.getBoundingClientRect();
    const at = { left: Math.max(8, Math.min(r.left + 24, window.innerWidth - 340)), top: r.top + 40 };
    // On My Pad for Every Book, words go straight to this book's Story Brain; tasks and labels belong to a book's pad.
    if (which === 'mine') setAdding({ text, at }); else setPick({ text, entryId, at });
  }
  const act = async (f: () => Promise<unknown>) => { setError(''); try { await f(); await loadMarks(); } catch (e) { setError((e as Error).message); } };
  const tick = (m: PadMark, done: boolean) => act(() => api.patch(`/api/pad/marks/${m.id}`, { done }));
  const setDue = (m: PadMark, due: string) => act(() => api.patch(`/api/pad/marks/${m.id}`, { due: due || null }));
  const takeOff = (m: PadMark) => act(() => api.del(`/api/pad/marks/${m.id}`));
  const open = marks.filter((m) => m.kind === 'task' && !m.done_at);
  const labels = useMemo(() => { const g = new Map<string, PadMark[]>(); for (const m of marks) if (m.kind === 'label') g.set(m.label, [...(g.get(m.label) ?? []), m]); return [...g.entries()].sort(([a], [b]) => a.localeCompare(b)); }, [marks]);

  return (
    <div className="pad">
      <div className="pad-head">
        <h2>Scratch Pad</h2>
        <button className="btn link small" onClick={onClose}>Close</button>
      </div>
      <nav className="pad-which small" aria-label="Which Pad">
        <button className="btn link small" aria-pressed={which === 'book'} onClick={() => choose('book')}>This Book's Pad</button>
        <button className="btn link small" aria-pressed={which === 'mine'} onClick={() => choose('mine')}>My Pad for Every Book</button>
      </nav>
      {which === 'book' && <nav className="pad-tabs small" aria-label="Scratch Pad">
        <button className="btn link small" aria-current={tab === 'pad' ? 'page' : undefined} onClick={() => setTab('pad')}>The Pad</button>
        <button className="btn link small" aria-current={tab === 'tasks' ? 'page' : undefined} onClick={() => setTab('tasks')}>My Tasks ({open.length})</button>
        <button className="btn link small" aria-current={tab === 'labels' ? 'page' : undefined} onClick={() => setTab('labels')}>Labels ({labels.length})</button>
      </nav>}
      {error && <div className="notice error small" role="alert">{error}</div>}
      {tab === 'tasks' && <MyTasks marks={marks} entries={entries ?? []} onTick={tick} onDue={setDue} onRemove={takeOff} />}
      {tab === 'labels' && <Labels groups={labels} entries={entries ?? []} onRemove={takeOff} />}
      {tab === 'pad' && (<>
        {which === 'book'
          ? <p className="small muted">A page to think on. It stays outside your manuscript, and nothing here counts in your word count. Select words, then right-click, to make them a task, give them a label, or add them to the Story Brain.</p>
          : <p className="small muted">Your own pad, the same in every book: for thinking that belongs to no one novel, such as your writing life, a series, or an idea for a book not started yet. Select words, then right-click, to add them to this book's Story Brain.</p>}
        <div className="row pad-actions">
          <button className="btn small" onClick={(e) => { e.currentTarget.blur(); void newEntry(); }}>New Entry</button>
          <button className="btn link small" aria-pressed={!lines} onClick={toggleLines}>{lines ? 'Lines Off' : 'Lines On'}</button>
        </div>
        {entries && entries.length === 0 && <p className="small muted">Click <strong>New Entry</strong> to start a page dated today.</p>}
        {entries?.map((e) => {
          const here = which === 'book' ? marks.filter((m) => m.entry_id === e.id) : [];
          return (
            <section key={e.id} className={lines ? 'pad-entry lined' : 'pad-entry'} aria-label={`Entry from ${when(e.created_at)}`}>
              <div className="pad-date">{e.kind === 'checkin' ? 'How Did Today Feel?, ' : ''}{when(e.created_at)}</div>
              <textarea data-pad={e.id} value={e.body} placeholder="Think it through here." rows={Math.max(6, e.body.split('\n').length + 1)}
                onChange={(x) => write(e.id, x.target.value)} onContextMenu={(x) => { const t = x.currentTarget; if (t.selectionEnd > t.selectionStart) { x.preventDefault(); offer(x, e.id); } }}
                onKeyDown={(x) => { if (x.ctrlKey && x.shiftKey && x.key.toLowerCase() === 'a') { x.preventDefault(); offer(x, e.id); } }} />
              {here.length > 0 && (
                <ul className="pad-marks" aria-label="Tasks and Labels From This Entry">
                  {here.map((m) => (
                    <li key={m.id} className={`pad-mark ${m.kind}${m.done_at ? ' done' : ''}`}>
                      <span className="pad-mark-text">{m.text}</span>
                      <span className="pad-mark-what">{m.kind === 'task' ? (m.done_at ? 'Task, done' : m.due ? `Task, due ${dueWords(m.due)}` : 'Task, no date') : `Label: ${m.label}`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!e.body.trim() && <button className="btn link small" onClick={() => void remove(e.id)}>Remove This Empty Entry</button>}
            </section>
          );
        })}
      </>)}
      {pick && <PadMenu ctx={ctx} pick={pick} onDone={async (msg) => { setPick(null); await loadMarks(); if (msg) setError(''); }} onMore={() => { setAdding({ text: pick.text, at: pick.at }); setPick(null); }} onClose={() => setPick(null)} />}
      {adding && <AddToBrain ctx={ctx} text={adding.text} at={adding.at} bornIn={null} onClose={() => setAdding(null)} />}
    </div>
  );
}

/** With the words you chose: make them a task, give them a label, or add them to the Story Brain. */
function PadMenu({ ctx, pick, onDone, onMore, onClose }: { ctx: Ctx; pick: Pick; onDone: (msg?: string) => void; onMore: () => void; onClose: () => void }) {
  const [step, setStep] = useState<'main' | 'task' | 'label'>('main');
  const [due, setDue] = useState('');
  const [label, setLabel] = useState('');
  const [beats, setBeats] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>(step === 'main' ? 'button' : 'input')?.focus(); }, [step]);
  useEffect(() => {
    if (step !== 'label' || beats.length) return;
    api.get(`/api/projects/${ctx.projectId}/board`).then((b: any) => setBeats([...new Set<string>(b.rows.flatMap((r: any) => r.beats.map((x: any) => String(x.name))))])).catch(() => {});
  }, [step, beats.length, ctx.projectId]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    window.addEventListener('keydown', k); window.addEventListener('mousedown', away);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('mousedown', away); };
  }, [onClose]);
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); onDone(); } catch (e) { setErr((e as Error).message); } };
  const short = pick.text.length > 60 ? `${pick.text.slice(0, 60)}…` : pick.text;
  return (
    <div className="pad-menu" role="menu" aria-label="With the Words You Chose" ref={box} style={{ left: pick.at.left, top: pick.at.top }}>
      <p className="pad-menu-words">"{short}"</p>
      <button role="menuitem" className="pad-menu-item" aria-expanded={step === 'task'} onClick={() => setStep(step === 'task' ? 'main' : 'task')}>Make It a Task</button>
      {step === 'task' && (
        <form className="pad-menu-form" onSubmit={(e) => { e.preventDefault(); void run(() => api.post(`/api/projects/${ctx.projectId}/pad/marks`, { entryId: pick.entryId, kind: 'task', text: pick.text, due: due || null })); }}>
          <label>Due <input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <span className="small muted">Leave it empty for no date.</span>
          <button className="btn write small" type="submit">Add the Task</button>
        </form>
      )}
      <button role="menuitem" className="pad-menu-item" aria-expanded={step === 'label'} onClick={() => setStep(step === 'label' ? 'main' : 'label')}>Give It a Label</button>
      {step === 'label' && (
        <form className="pad-menu-form" onSubmit={(e) => { e.preventDefault(); void run(() => api.post(`/api/projects/${ctx.projectId}/pad/marks`, { entryId: pick.entryId, kind: 'label', text: pick.text, label })); }}>
          <label>Label <input type="text" list="pad-beats" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="A beat, or your own words" /></label>
          <datalist id="pad-beats">{beats.map((b) => <option key={b} value={b} />)}</datalist>
          <button className="btn write small" type="submit" disabled={!label.trim()}>Add the Label</button>
        </form>
      )}
      <button role="menuitem" className="pad-menu-item" onClick={() => void run(() => capture(ctx.projectId, null, pick.text, 'question'))}>Add to Story Brain as a Question</button>
      <button role="menuitem" className="pad-menu-item" onClick={() => void run(() => capture(ctx.projectId, null, pick.text, 'idea'))}>Add to Story Brain as an Idea</button>
      <button role="menuitem" className="pad-menu-item quiet" onClick={onMore}>More Ways to Add to the Story Brain</button>
      {err && <p className="notice error small" role="alert">{err}</p>}
    </div>
  );
}

function MyTasks({ marks, entries, onTick, onDue, onRemove }: { marks: PadMark[]; entries: Entry[]; onTick: (m: PadMark, done: boolean) => void; onDue: (m: PadMark, due: string) => void; onRemove: (m: PadMark) => void }) {
  const [showDone, setShowDone] = useState(false);
  const today = todayKey();
  const tasks = marks.filter((m) => m.kind === 'task');
  const open = tasks.filter((m) => !m.done_at).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.created_at.localeCompare(b.created_at));
  const done = tasks.filter((m) => m.done_at);
  const from = (m: PadMark) => { const e = entries.find((x) => x.id === m.entry_id); return e ? `From the pad, ${shortDay(e.created_at)}.` : ''; };
  const item = (m: PadMark) => (
    <li key={m.id} className={`task-item${m.done_at ? ' done' : ''}`}>
      <label className="task-check"><input type="checkbox" checked={!!m.done_at} onChange={(e) => onTick(m, e.target.checked)} /><span>{m.text}</span></label>
      <div className="task-meta small">
        <span className={!m.done_at && m.due && m.due < today ? 'task-late' : 'muted'}>{m.due ? (m.due < today && !m.done_at ? `Was due ${dueWords(m.due)}.` : m.due === today ? 'Due today.' : `Due ${dueWords(m.due)}.`) : 'No date.'} {from(m)}</span>
        {!m.done_at && <label className="task-due">Due <input type="date" value={m.due ?? ''} onChange={(e) => onDue(m, e.target.value)} aria-label={`Due Date for ${m.text.slice(0, 40)}`} /></label>}
        <button className="btn link small" onClick={() => onRemove(m)}>Remove</button>
      </div>
    </li>
  );
  return (
    <section aria-label="My Tasks" className="pad-tasks">
      <h3>My Tasks</h3>
      {open.length === 0 ? <p className="small muted">No open tasks. On the pad, select words and right-click, then <strong>Make It a Task</strong>.</p> : <ul className="task-list">{open.map(item)}</ul>}
      <p className="small muted">Tasks due today, or past due, also show on Where Was I?</p>
      {done.length > 0 && <button className="btn link small" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{showDone ? 'Hide Done' : `Done (${done.length})`}</button>}
      {showDone && <ul className="task-list">{done.map(item)}</ul>}
    </section>
  );
}

function Labels({ groups, entries, onRemove }: { groups: [string, PadMark[]][]; entries: Entry[]; onRemove: (m: PadMark) => void }) {
  const [at, setAt] = useState<string | null>(null);
  const shown = groups.find(([l]) => l === at);
  const from = (m: PadMark) => { const e = entries.find((x) => x.id === m.entry_id); return e ? shortDay(e.created_at) : ''; };
  return (
    <section aria-label="Labels" className="pad-labels">
      <h3>Labels</h3>
      <p className="small muted">A label is a beat, such as <strong>Theme Stated</strong>, or words of your own. Choose one to gather every note that carries it.</p>
      {groups.length === 0 ? <p className="small muted">No labels yet. On the pad, select words and right-click, then <strong>Give It a Label</strong>.</p> : (
        <div className="row small">{groups.map(([l, ms]) => <button key={l} className="chip" aria-pressed={at === l} onClick={() => setAt(at === l ? null : l)}>{l} ×{ms.length}</button>)}</div>
      )}
      {shown && (
        <ul className="label-list" aria-label={`Notes Labeled ${shown[0]}`}>
          {shown[1].map((m) => <li key={m.id}><span className="pad-mark-text label">{m.text}</span> <span className="small muted">{from(m)}</span> <button className="btn link small" onClick={() => onRemove(m)}>Take Off the Label</button></li>)}
        </ul>
      )}
    </section>
  );
}

/** On Where Was I?: tasks from the Scratch Pad that are due today or past due. */
export function TasksDue({ ctx }: { ctx: Ctx }) {
  const [due, setDue] = useState<PadMark[] | null>(null);
  const load = () => api.get(`/api/projects/${ctx.projectId}/pad/due?day=${todayKey()}`).then(setDue).catch(() => setDue([]));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!due || due.length === 0) return null;
  const today = todayKey();
  return (
    <section className="section tasks-due" aria-label="Tasks Due Today">
      <h2>Tasks Due Today</h2>
      <ul className="task-list">
        {due.map((m) => (
          <li key={m.id} className="task-item">
            <label className="task-check"><input type="checkbox" onChange={() => void api.patch(`/api/pad/marks/${m.id}`, { done: true }).then(load)} /><span>{m.text}</span></label>
            <div className="task-meta small"><span className={m.due! < today ? 'task-late' : 'muted'}>{m.due! < today ? `Was due ${dueWords(m.due!)}.` : 'Due today.'} From your Scratch Pad.</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
