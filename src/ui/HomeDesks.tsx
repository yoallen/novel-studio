import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// Where Was I? for a publication and a nonfiction book: what each one needs to see when she comes back.
// A publication: the next issue, its lineup and what it still needs, what is running late, what comes after.
// A nonfiction book: who it is for, what each chapter promises, and what The Back of the Book still needs.

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const n = (x: number) => x.toLocaleString('en-US');
const daysTo = (d: string, today: string) => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
const ISSUE_STATUSES: [string, string][] = [['planning', 'Planning'], ['in_progress', 'In Progress'], ['ready', 'Ready'], ['sent', 'Sent']];
const FREQ: Record<string, string> = { daily: 'every day', weekly: 'every week', biweekly: 'every two weeks', monthly: 'every month', quarterly: 'every quarter', occasional: 'when it is ready' };

/** The publication's desk on Where Was I?: the next issue, everything it needs, and what follows it. */
export function IssueDesk({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/issue-desk`).then(setD).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <div className="notice error small" role="alert">{error}</div>;
  if (!d) return null;
  const nx = d.next;
  const email = (d.delivery ?? []).includes('email');

  async function setIssue(patch: Record<string, string>) {
    try { await api.patch(`/api/chapters/${nx.id}/issue`, patch); await load(); } catch (e) { setError((e as Error).message); }
  }
  async function addPiece() {
    try { const s = await api.post(`/api/chapters/${nx.id}/scenes`, {}); ctx.openScene(s.id); } catch (e) { setError((e as Error).message); }
  }
  async function planIssue() {
    try { await api.post(`/api/projects/${ctx.projectId}/new-issue`, {}); await load(); } catch (e) { setError((e as Error).message); }
  }

  // What the next issue still needs before it can go out, in the order an editor would check.
  const needs: string[] = [];
  if (nx) {
    if (!nx.date) needs.push('A date to go out.');
    if (!nx.pieces.length) needs.push('Its first piece.');
    const unwritten = nx.pieces.filter((p: any) => ['idea', 'pitched', 'assigned'].includes(p.status)).length;
    if (unwritten) needs.push(`${unwritten === 1 ? 'One piece' : `${unwritten} pieces`} still to draft.`);
    const unedited = nx.pieces.filter((p: any) => p.status === 'drafted').length;
    if (unedited) needs.push(`${unedited === 1 ? 'One piece' : `${unedited} pieces`} drafted, still to edit.`);
    if (nx.toCheck) needs.push(`${nx.toCheck === 1 ? 'One thing' : `${nx.toCheck} things`} still to check: facts, quotes or links.`);
    if (email && !nx.subject?.trim()) needs.push('A subject line for the email.');
    if (email && !nx.preview?.trim()) needs.push('Preview text, the line readers see beside the subject.');
  }
  const when = nx?.date ? (() => { const k = daysTo(nx.date, d.today); return k === 0 ? 'goes out today' : k === 1 ? 'goes out tomorrow' : k > 1 ? `goes out in ${k} days` : `was due ${k === -1 ? 'yesterday' : `${-k} days ago`}`; })() : '';

  return (
    <section className="issue-desk" aria-labelledby="issue-desk-h">
      <h3 id="issue-desk-h">The Next Issue</h3>
      {!nx ? (
        <>
          <p>{d.sent ? 'Every issue so far has gone out.' : 'No issue is planned yet.'}{d.nextDate ? ` The next one would go out ${day(d.nextDate)}, ${FREQ[d.frequency] ?? ''}.` : ''}</p>
          <div className="row"><button className="btn" onClick={() => void planIssue()}>Plan the Next Issue</button><button className="btn link small" onClick={() => ctx.go('calendar')}>Editorial Calendar</button></div>
        </>
      ) : (
        <>
          <p className="issue-desk-title"><span className="issue-desk-name">{nx.title}</span>{nx.date ? <span className="issue-desk-when">{day(nx.date)}, {when}</span> : <span className="issue-desk-when">No date yet</span>}</p>
          {nx.theme && <p className="small muted" style={{ margin: '0 0 0.5rem' }}>{nx.theme}</p>}
          <div className="row small" style={{ marginBottom: '0.75rem' }}>
            <label className="row">Status
              <select value={nx.status} onChange={(e) => void setIssue({ status: e.target.value })} style={{ width: 'auto' }}>
                {ISSUE_STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="row">Goes Out
              <input type="date" value={nx.date} onChange={(e) => void setIssue({ date: e.target.value })} style={{ width: 'auto' }} />
            </label>
            <span className="muted">{n(nx.words)}{d.issueWords ? ` of a usual ${n(d.issueWords)}` : ''} words</span>
          </div>
          {email && (nx.subject || nx.preview) && (
            <dl className="issue-desk-email small">
              {nx.subject && <><dt>Subject Line</dt><dd>{nx.subject}</dd></>}
              {nx.preview && <><dt>Preview Text</dt><dd>{nx.preview}</dd></>}
            </dl>
          )}
          <h4 className="issue-desk-sub">The Lineup</h4>
          {nx.pieces.length === 0 ? <p className="small muted">Nothing in this issue yet.</p> : (
            <ol className="cal-pieces issue-desk-pieces">
              {nx.pieces.map((p: any) => (
                <li key={p.id} data-late={p.late ? 'yes' : undefined}>
                  <button className="btn link" onClick={() => ctx.openScene(p.id)}>{p.title}</button>
                  {p.department && <span className="cal-dept">{p.department}</span>}
                  <span className="small muted"> {p.statusName}{p.stageName && !['ready', 'published'].includes(p.status) ? `, ${p.stageName.toLowerCase()}` : ''}{p.deadline ? `, due ${short(p.deadline)}` : ''}{p.late ? ', late' : ''}. {n(p.words)}{p.assignedWords ? ` of ${n(p.assignedWords)}` : ''} words.</span>
                </li>
              ))}
            </ol>
          )}
          {needs.length > 0 ? (
            <>
              <h4 className="issue-desk-sub">Before It Goes Out</h4>
              <ul className="small issue-desk-needs">{needs.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          ) : <p className="small">Everything in this issue is written, edited and checked. Send it out, then set its status to Sent.</p>}
          <div className="row small">
            <button className="btn small" onClick={() => void addPiece()}>Add a Piece to This Issue</button>
            <button className="btn link small" onClick={() => ctx.go('calendar')}>Editorial Calendar</button>
          </div>
        </>
      )}

      {d.late.filter((p: any) => p.issueId !== nx?.id).length > 0 && (
        <>
          <h4 className="issue-desk-sub">Running Late in Later Issues</h4>
          <ul className="cal-pieces">{d.late.filter((p: any) => p.issueId !== nx?.id).map((p: any) => (
            <li key={p.id} data-late="yes"><button className="btn link" onClick={() => ctx.openScene(p.id)}>{p.title}</button> <span className="small muted">{p.issue}, was due {short(p.deadline)}.</span></li>
          ))}</ul>
        </>
      )}
      {d.after.length > 0 && (
        <>
          <h4 className="issue-desk-sub">After That</h4>
          <ul className="small issue-desk-after">{d.after.map((i: any) => <li key={i.id}><strong>{i.title}</strong> <span className="muted">{i.date ? day(i.date) : 'no date yet'}, {i.statusName}, {i.pieces === 1 ? 'one piece' : `${i.pieces} pieces`}</span></li>)}</ul>
        </>
      )}
      {(d.sent > 0 || d.published > 0) && <p className="small muted">So far: {d.sent === 1 ? 'one issue' : `${n(d.sent)} issues`} sent, {d.published === 1 ? 'one piece' : `${n(d.published)} pieces`} published.</p>}
    </section>
  );
}

/** The nonfiction book's desk on Where Was I?: who it is for, what each chapter promises, what the back still needs. */
export function BookDesk({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/book-desk`).then(setD).catch(() => setD(null)); }, [ctx.projectId]);
  if (!d) return null;
  const { plan, chapters, back } = d;
  const open: string[] = [];
  if (back.permissionsOpen) open.push(`${back.permissionsOpen === 1 ? 'One permission' : `${back.permissionsOpen} permissions`} still to get`);
  if (back.peopleOpen) open.push(`${back.peopleOpen === 1 ? 'one real person' : `${back.peopleOpen} real people`} not yet asked`);
  return (
    <section className="book-desk" aria-labelledby="book-desk-h">
      <h3 id="book-desk-h">The Book at a Glance</h3>
      {plan.reader || plan.takeaway ? (
        <dl className="book-desk-plan">
          {plan.reader && <><dt>Who It Is For</dt><dd>{plan.reader}</dd></>}
          {plan.takeaway && <><dt>What They Take Away</dt><dd>{plan.takeaway}</dd></>}
        </dl>
      ) : <p className="small muted">Who this book is for, and what they take away, is still blank. <button className="btn link small" onClick={() => ctx.go('setup')}>Book Setup</button></p>}
      {chapters.length > 0 && (
        <>
          <h4 className="issue-desk-sub">What Each Chapter Promises</h4>
          <p className="small muted" style={{ marginTop: 0 }}>{chapters.length === 1
            ? `Your one chapter ${d.withPromise ? 'has a promise on its Chapter Card' : 'has no promise on its Chapter Card yet'}${d.withTakeaway ? ', and a takeaway.' : ', and no takeaway yet.'}`
            : `${d.withPromise} of ${chapters.length} chapters have a promise on their Chapter Cards, and ${d.withTakeaway} ${d.withTakeaway === 1 ? 'has' : 'have'} a takeaway.`}</p>
          <ol className="book-desk-chapters">
            {chapters.slice(0, 12).map((c: any) => (
              <li key={c.id}>
                {c.firstSceneId ? <button className="btn link" onClick={() => ctx.openScene(c.firstSceneId)}>{c.title}</button> : <strong>{c.title}</strong>}
                <span className="small muted"> {n(c.words)} words</span>
                <div className="small">{c.promise ? c.promise : <span className="faint">No promise yet.</span>}</div>
              </li>
            ))}
          </ol>
          {chapters.length > 12 && <p className="small faint">And {chapters.length - 12} more.</p>}
        </>
      )}
      <p className="small">
        <strong>The Back of the Book:</strong> {back.sources === 1 ? 'one source' : `${n(back.sources)} sources`}, {back.notes === 1 ? 'one note' : `${n(back.notes)} notes`}, {back.indexTerms === 1 ? 'one index term' : `${n(back.indexTerms)} index terms`}{open.length ? <>; <span className="remind-waiting">{open.join(', ')}</span></> : ''}.{' '}
        <button className="btn link small" onClick={() => ctx.go('backmatter')}>The Back of the Book</button>
      </p>
    </section>
  );
}

const PUB_QS: { key: string; label: string; hint: string; long?: boolean }[] = [
  { key: 'audience', label: 'Who Is It For?', hint: 'One reader, as clearly as you can see them: who they are and what they come for.', long: true },
  { key: 'promise', label: 'What Does Every Issue Promise Them?', hint: 'What they can count on, issue after issue. This is why they open it.', long: true },
  { key: 'lead', label: 'What Leads the First Issue?', hint: 'A working headline for its first piece.' },
];
const NF_QS: { key: string; label: string; hint: string; long?: boolean }[] = [
  { key: 'reader', label: 'Who Is This Book For?', hint: 'The one reader who needs it most, and where they are when they pick it up.', long: true },
  { key: 'takeaway', label: 'What Will They Take Away?', hint: 'What they know, can do or believe by the last page that they did not on the first.', long: true },
  { key: 'why', label: 'Why Are You the One to Write It?', hint: 'What you lived, studied or did that gives you the right.', long: true },
  { key: 'chapter', label: 'What Is Your First Chapter?', hint: 'A working title.' },
  { key: 'chapterPromise', label: 'What Does It Promise the Reader?', hint: 'What they get from this chapter alone.', long: true },
];

/** A blank publication's or nonfiction book's first questions, in place of the novel's Plant the Seed. */
export function PressSeed({ ctx, onPlanted }: { ctx: Ctx; onPlanted: () => void }) {
  const pub = ctx.project?.profile?.kind === 'publication';
  const [show, setShow] = useState(false);
  const [a, setA] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    if (ctx.project?.profile?.seedStart) { setShow(false); return; }
    if (pub) api.get(`/api/projects/${ctx.projectId}/press/masthead`).then((m: any) => api.get(`/api/projects/${ctx.projectId}/calendar`).then((c: any) => setShow(!m.audience && !m.promise && !c.issues.some((i: any) => i.pieces.some((p: any) => p.words > 0))))).catch(() => setShow(false));
    else api.get(`/api/projects/${ctx.projectId}/press/bookPlan`).then((p: any) => setShow(!p.reader && !p.takeaway && !p.why)).catch(() => setShow(false));
  }, [ctx.projectId, ctx.project?.profile?.seedStart, pub]);
  if (!show) return null;
  const qs = pub ? PUB_QS : NF_QS;
  const any = Object.values(a).some((v) => v.trim());
  async function plant() {
    setError('');
    try {
      const r = await api.post(`/api/projects/${ctx.projectId}/press-seed`, a);
      await ctx.refreshProject(); setShow(false);
      if (r.sceneId) ctx.openScene(r.sceneId); else onPlanted();
    } catch (e) { setError((e as Error).message); }
  }
  async function skip() { await api.post(`/api/projects/${ctx.projectId}/seed/skip`).catch(() => {}); await ctx.refreshProject(); setShow(false); }
  return (
    <section className="seed" aria-labelledby="seed-h">
      <h3 id="seed-h">{pub ? 'Start Your Publication' : 'Start Your Book'}</h3>
      <p className="small muted">{pub
        ? 'Three questions every editor answers before the first issue. Answer any you like; skip the rest. Who it is for and its promise go on the masthead in Publication Setup, and the first headline becomes the first piece of your first issue.'
        : 'Five questions every nonfiction author answers before the first chapter. Answer any you like; skip the rest. Your answers go into Book Setup and your first chapter\'s Chapter Card, and you can change them any time.'}</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <div className="seed-qs">
        {qs.map((q) => (
          <label key={q.key} className="field">
            <span>{q.label}</span>
            {q.long
              ? <textarea rows={2} value={a[q.key] ?? ''} onChange={(e) => setA({ ...a, [q.key]: e.target.value })} placeholder={q.hint} />
              : <input type="text" value={a[q.key] ?? ''} onChange={(e) => setA({ ...a, [q.key]: e.target.value })} placeholder={q.hint} maxLength={300} />}
          </label>
        ))}
      </div>
      <div className="row">
        <button className="btn" disabled={!any} onClick={() => void plant()}>Start It</button>
        <button className="btn link small" onClick={() => void skip()}>Not Now</button>
      </div>
    </section>
  );
}
