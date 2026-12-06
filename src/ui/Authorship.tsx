import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { HAS_AI } from '../edition';
import { BRAND } from '../brand';
import { clockTime } from './clock';
import { download, SavedNote, type Saved } from './FilesView';

// The Authorship Record: how this book was written, kept on her computer and shared only if she chooses.
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
const q = tz ? `?tz=${encodeURIComponent(tz)}` : '';
const n = (x: number) => x.toLocaleString();
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const HOW = { paste: 'Pasted', import: 'Imported', made: 'Came in with a new scene' } as const;

interface Piece { id: string; kind: keyof typeof HOW; at: string; day: string; sceneTitle: string; words: number; from: string | null; mine: boolean; note: string }

export function AuthorshipView({ ctx }: { ctx: Ctx }) {
  const [r, setR] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [making, setMaking] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [made, setMade] = useState<{ filename: string; mime: string; data: string } | null>(null);
  const [allDays, setAllDays] = useState(false);
  const load = useCallback(() => api.get(`/api/projects/${ctx.projectId}/authorship${q}`).then(setR).catch((e) => setError(e.message)), [ctx.projectId]);
  useEffect(() => { void load(); }, [load]);
  async function mark(p: Piece, change: { mine?: boolean; note?: string }) {
    // Shown at once, then the counts are read again.
    setR((cur: any) => (cur ? { ...cur, pieces: cur.pieces.map((x: Piece) => (x.id === p.id ? { ...x, ...change } : x)) } : cur));
    try { await api.put(`/api/projects/${ctx.projectId}/authorship/pieces/${p.id}`, change); } catch (e) { setError((e as Error).message); }
    await load();
  }
  async function report() {
    setMaking(true); setError(''); setSaved(null);
    try { const f = await api.post(`/api/projects/${ctx.projectId}/authorship/report${q}`, {}); setMade(f); setSaved(await download(f)); }
    catch (e) { setError((e as Error).message); } finally { setMaking(false); }
  }
  if (!r) return <div className="scroll"><div className="content">{error ? <div className="notice error">{error}</div> : <p className="muted">Opening the record…</p>}</div></div>;
  const board = HAS_AI || r.board.conversations > 0;
  const days = [...r.daily].reverse();
  return (
    <div className="scroll"><div className="content auth">
      <h1>The Authorship Record</h1>
      <p className="auth-lede">How <em>{r.title}</em> was written, kept on your computer. Shared only if you choose.</p>
      {error && <div className="notice error">{error}</div>}
      <div className="auth-stats" style={{ gridTemplateColumns: `repeat(${board ? 4 : 3}, minmax(0, 1fr))` }}>
        <div className="auth-stat"><p className="auth-num">{n(r.yours)}</p><p className="auth-label">words written by you</p>{r.claimed > 0 && <p className="auth-more">{n(r.claimed)} of them pasted or imported, and marked as yours</p>}</div>
        <div className="auth-stat"><p className="auth-num">{n(r.brought)}</p><p className="auth-label">words pasted or brought in</p></div>
        <div className="auth-stat"><p className="auth-num">{n(r.days)}</p><p className="auth-label">days of writing</p>{r.firstDay && <p className="auth-more">since {shortDay(r.firstDay)}</p>}</div>
        {board && <div className="auth-stat"><p className="auth-num">0</p><p className="auth-label">words written by the Sounding Board</p><p className="auth-more">It has no way to write in your pages.</p></div>}
      </div>

      <div className="auth-two">
        <section className="auth-card" aria-label="What It Holds">
          <h2>What It Holds</h2>
          <ul>
            <li><strong>Your daily word counts,</strong> from your first writing day to today.</li>
            <li><strong>Every version of each scene,</strong> from the Story Trail, so the book can be seen growing draft by draft.</li>
            <li><strong>Pasted and imported text, marked as such,</strong> with where it came from. If it was yours to begin with, such as your notes or an earlier draft, mark it <strong>This Was Mine</strong> below and it counts as your writing.</li>
            {board && <li><strong>What the Sounding Board did:</strong> {r.board.conversations ? `${n(r.board.conversations)} conversation${r.board.conversations === 1 ? '' : 's'}, ${n(r.board.asked)} question${r.board.asked === 1 ? '' : 's'} from you and ${n(r.board.answered)} answer${r.board.answered === 1 ? '' : 's'}.` : 'nothing yet for this book.'} Anything it said reaches your pages only if you paste it, and then it shows here as pasted.</li>}
          </ul>
        </section>
        <section className="auth-share" aria-label="Share It, If You Choose">
          <h2>Share It, If You Choose</h2>
          <p>For a publisher, an agent or a contest that asks how the book was written. A PDF of the summary and the timeline. Your words themselves stay out of it.</p>
          <button className="btn write" disabled={making} onClick={() => void report()}>{making ? 'Making the Report' : 'Make the Report'}</button>
          {saved && made && <SavedNote saved={saved} onAgain={() => void download(made).then(setSaved)} />}
          <p className="small muted">Nothing leaves your computer unless you send the file yourself.</p>
        </section>
      </div>

      <section className="auth-section" aria-label="Pasted and Brought In">
        <h2>Pasted and Brought In</h2>
        {r.pieces.length === 0 ? <p className="muted">Nothing pasted or imported yet. Every word in this book so far was typed here.</p> : (<>
          <p className="small muted">Words that arrived by pasting or by importing a file, oldest first. Mark the ones that were your own work to begin with, and add where each came from if you like.</p>
          <ul className="auth-pieces">
            {r.pieces.map((p: Piece) => (
              <li key={p.id} className="auth-piece">
                <div className="auth-piece-what">
                  <strong>{n(p.words)} words</strong> in <span className="auth-scene">{p.sceneTitle}</span>
                  <span className="small muted auth-piece-how">{HOW[p.kind]}{p.from ? ` from "${p.from}"` : ''}, {shortDay(p.day)}, {clockTime(new Date(p.at))}</span>
                </div>
                <label className="row small auth-mine"><input type="checkbox" checked={p.mine} onChange={(e) => void mark(p, { mine: e.target.checked })} />This Was Mine</label>
                <label className="field auth-note"><span>Where It Came From</span><input type="text" defaultValue={p.note} placeholder={p.kind === 'paste' ? 'Your notes, an earlier draft…' : ''} maxLength={300} onBlur={(e) => { if (e.target.value !== p.note) void mark(p, { note: e.target.value }); }} /></label>
              </li>
            ))}
          </ul>
        </>)}
      </section>

      <section className="auth-section" aria-label="Your Writing Days">
        <h2>Your Writing Days</h2>
        {days.length === 0 ? <p className="muted">Your first writing day will show here, with its word count.</p> : (<>
          <ul className="auth-days">{(allDays ? days : days.slice(0, 14)).map((d: { day: string; words: number }) => <li key={d.day}><span>{day(d.day)}</span><span className="auth-days-n">{n(d.words)} words</span></li>)}</ul>
          {days.length > 14 && <button className="btn link small" onClick={() => setAllDays(!allDays)}>{allDays ? 'Show the Last Two Weeks' : `Show All ${days.length} Days`}</button>}
        </>)}
      </section>

      <p className="small faint">Read from the saved versions of every scene. Typed words are counted after cuts, so the number is what stays on the page. Changes from an editor's marked-up file are not counted as anyone's writing. Opens from Import and Export and from Story Trail. {BRAND.name} keeps this record whether or not you ever share it.</p>
    </div></div>
  );
}
