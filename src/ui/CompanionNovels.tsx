import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// Companion novels: one story told from different sides, in books that share events. Each event lives once;
// each book says whether it tells it, hides it, or was not there, and where.
type Mode = 'tells' | 'hides' | 'absent' | '';
interface Data { books: { id: string; title: string }[]; others: { id: string; title: string }[]; events: { id: string; title: string; when: string; tellings: Record<string, { mode: Mode; where: string; toldWhen?: string; who?: string }> }[] }
const MODE: Record<Exclude<Mode, ''>, string> = { tells: 'Tells It', hides: 'Hides It', absent: 'Not There' };

export function CompanionNovels({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<Data | null>(null);
  const [other, setOther] = useState('');
  const [title, setTitle] = useState(''); const [when, setWhen] = useState('');
  const [err, setErr] = useState('');
  const base = `/api/projects/${ctx.projectId}`;
  useEffect(() => { api.get(`${base}/companions`).then(setD).catch((e) => setErr(e.message)); }, [base]);
  const act = async (f: () => Promise<Data>) => { setErr(''); try { setD(await f()); } catch (e) { setErr((e as Error).message); } };
  if (!d) return <p className="muted">{err || 'Opening…'}</p>;
  const joined = d.books.length > 1;
  // This book first, then its companions.
  const books = [...d.books.filter((b) => b.id === ctx.projectId), ...d.books.filter((b) => b.id !== ctx.projectId)];
  return (
    <div className="companions">
      <h2>Companion Novels</h2>
      <p className="muted">One story told from different sides, in books that share events. Each shared event lives once; each book says whether it <strong>tells it</strong>, <strong>hides it</strong> or <strong>was not there</strong>, and where. Change an event, and every companion sees it.</p>
      {err && <div className="notice error" role="alert">{err}</div>}
      {joined && <p className="small">Joined with {books.filter((b) => b.id !== ctx.projectId).map((b) => <em key={b.id}>{b.title}</em>).reduce((a: React.ReactNode[], x, i) => (i ? [...a, ', ', x] : [x]), [])}. <button className="btn link small" onClick={() => void act(() => api.del(`${base}/companions`))}>This Book Leaves Its Companions</button></p>}
      {d.others.length > 0 && (
        <form className="row companions-join" onSubmit={(e) => { e.preventDefault(); if (other) void act(() => api.post(`${base}/companions`, { otherId: other })).then(() => setOther('')); }}>
          <label className="field"><span>{joined ? 'Add Another Companion' : 'Join a Companion Book'}</span>
            <select value={other} onChange={(e) => setOther(e.target.value)}><option value="">Choose a Book From Your Shelf</option>{d.others.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label>
          <button className="btn" type="submit" disabled={!other}>Join as Companions</button>
        </form>
      )}
      {!joined && d.others.length === 0 && <p className="small muted">Start the other book in the Library first; then join them here.</p>}
      {joined && (<>
        <table className="shared-events">
          <thead><tr><th scope="col">The Event</th>{books.map((b) => <th key={b.id} scope="col">{b.title}{b.id === ctx.projectId ? <span className="faint small"> (this book)</span> : null}</th>)}</tr></thead>
          <tbody>{d.events.map((ev) => (
            <tr key={ev.id}>
              <th scope="row"><strong>{ev.title}</strong>{ev.when && <span className="small muted"><br />{ev.when}</span>}<br /><button className="btn link small" onClick={() => void act(() => api.del(`${base}/shared-events/${ev.id}`))}>Remove</button></th>
              {books.map((b) => {
                const t = ev.tellings[b.id] ?? { mode: '' as Mode, where: '' };
                if (b.id !== ctx.projectId) return <td key={b.id} data-mode={t.mode || 'open'}>{t.mode ? <><span className="shared-mode">{MODE[t.mode]}:</span> {t.where}{t.toldWhen && <span className="small muted"><br />When: {t.toldWhen}</span>}{t.who && <span className="small muted"><br />There: {t.who}</span>}</> : <span className="faint">Not decided in that book yet.</span>}</td>;
                const save = (patch: Partial<typeof t>) => void act(() => api.patch(`${base}/shared-events/${ev.id}`, { telling: { mode: t.mode, where: t.where, toldWhen: t.toldWhen ?? '', who: t.who ?? '', ...patch } }));
                return (
                  <td key={b.id} data-mode={t.mode || 'open'}>
                    <select aria-label={`How ${b.title} Tells "${ev.title}"`} value={t.mode} onChange={(e) => save({ mode: e.target.value as Mode })}>
                      <option value="">Not Decided</option><option value="tells">Tells It</option><option value="hides">Hides It</option><option value="absent">Not There</option>
                    </select>
                    <textarea rows={2} defaultValue={t.where} key={`${ev.id}-${t.where}`} aria-label={`Where and How, in ${b.title}`} placeholder="Where, and how: Chapter 9, as a memory." onBlur={(e) => { if (e.target.value !== t.where) save({ where: e.target.value }); }} />
                    {(t.mode === 'tells' || t.mode === 'hides') && (<>
                      <input type="text" className="shared-fact" defaultValue={t.toldWhen ?? ''} key={`${ev.id}-w-${t.toldWhen ?? ''}`} aria-label={`When, in ${b.title}`} placeholder="When, in this book: 11:40 p.m." onBlur={(e) => { if (e.target.value !== (t.toldWhen ?? '')) save({ toldWhen: e.target.value }); }} />
                      <input type="text" className="shared-fact" defaultValue={t.who ?? ''} key={`${ev.id}-p-${t.who ?? ''}`} aria-label={`Who Is There, in ${b.title}`} placeholder="Who is there: Cyrus, Eli" onBlur={(e) => { if (e.target.value !== (t.who ?? '')) save({ who: e.target.value }); }} />
                    </>)}
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table>
        {d.events.length === 0 && <p className="small muted">No shared events yet. Add the first one below.</p>}
        <form className="row companions-add" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { const t = title, w = when; setTitle(''); setWhen(''); void act(() => api.post(`${base}/shared-events`, { title: t, when: w })); } }}>
          <label className="field"><span>A Shared Event</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The night Eli drowned" /></label>
          <label className="field"><span>When (Optional)</span><input type="text" value={when} onChange={(e) => setWhen(e.target.value)} placeholder="October 2012" /></label>
          <button className="btn write" type="submit" disabled={!title.trim()}>Add the Event</button>
        </form>
      </>)}
    </div>
  );
}
