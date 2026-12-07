// Where Was I?, the home page of a book: the next thing to write, how the words are going, notes left for later,
// questions still open. Publications and nonfiction books add their own desks (HomeDesks.tsx).
import { CommonThings } from './HowTo';
import { RoomRemind, roomTopics } from './RemindMe';
import { BRAND } from '../brand';
import { LOOSE_ENDS } from '../core/labels';
import { FoundPanel, type FoundReport } from './FoundPanel';
import { Pages } from './Pages';
import { CoachCard } from './Coach';
import { useEffect, useState } from 'react';
import { api } from './api';
import { WallDisplay } from './Wall';
import { TasksDue } from './ScratchPad';
import type { Ctx } from './App';
import { DraftingProgress, BookMap } from './Progress';
import { ShelfPage } from './Ink';
import { SeedStart } from './SeedStart';
import { LaterList } from './LaterList';
import { IssueDesk, BookDesk, PressSeed } from './HomeDesks';
import { V } from './vocab';

// "Where was I?" (R-B-018) with the Next Writing Action as the one thing that stands out (R-B-015).
export function Home({ ctx }: { ctx: Ctx }) {
  const [wall, setWall] = useState(false);
  const [w, setW] = useState<any>(null);
  const [week, setWeek] = useState<any>(null);
  // New on your pages, for the whole book: it waits here until she goes through it.
  const [found, setFound] = useState<FoundReport | null>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/found`).then((r: FoundReport) => setFound({ names: r.names, scene: null })).catch(() => setFound(null)); }, [ctx.projectId]);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = () => Promise.all([api.get(`/api/projects/${ctx.projectId}/where-was-i`), api.get(`/api/projects/${ctx.projectId}/this-week`)])
      .then(([a, b]) => { setW(a); setWeek(b); }).catch((e) => setError(e.message));
    void load();
    // Notes from the road can arrive while this page is open.
    const f = () => void load();
    window.addEventListener('ns-captured', f);
    return () => window.removeEventListener('ns-captured', f);
  }, [ctx.projectId]);

  // A question, decision or thought opens its own record in the Story Brain.
  function openRecord(id: string) {
    try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ }
    ctx.go('brain');
  }

  async function write() {
    if (w?.nextAction?.sceneId) { ctx.openScene(w.nextAction.sceneId); return; }
    // The next planned scene: its page is made where the plan puts it, then opened.
    if (w?.nextAction?.planId) { const s = await api.post(`/api/elements/${w.nextAction.planId}/write-scene`, {}); ctx.openScene(s.id); return; }
    // Make a place to write and go straight there: planning is never required first (R-B-013).
    const o = await api.get(`/api/projects/${ctx.projectId}/outline`);
    let chapterId = o.chapters[o.chapters.length - 1]?.id;
    if (!chapterId) chapterId = (await api.post(`/api/projects/${ctx.projectId}/chapters`, {})).id;
    const s = await api.post(`/api/chapters/${chapterId}/scenes`, {});
    ctx.openScene(s.id);
  }

  const kind = V().kind; const pub = kind === 'publication', nf = kind === 'nonfiction';
  const [setUp, setSetUp] = useState(true);
  useEffect(() => { if (pub) api.get(`/api/projects/${ctx.projectId}/press/masthead`).then((m: any) => setSetUp(!!(m.kit || m.frequency))).catch(() => {}); }, [ctx.projectId, pub]);
  if (error) return <div className="content"><div className="notice error">{error}</div></div>;
  if (!w) return <div className="content muted">Gathering where you left off…</div>;

  return (
    <div className="scroll"><div className="content">
      <header className="home-intro">
        <h1>Where Was I?</h1>
        <p className="home-intro-sub">This is <em>{ctx.project?.title ?? `your ${V().project}`}</em>'s home page.</p>
        <p className="home-intro-text">{pub
          ? <>{BRAND.name} opens here every time you come back to this publication. It picks up where you left off: the next piece to write, the next issue and what it still needs before it goes out, anything running late, notes you left for later, and questions still open. Whenever you lose your place, come back here.</>
          : nf
          ? <>{BRAND.name} opens here every time you come back to this book. It picks up where you left off: the next thing to write, what each chapter promises the reader, how your words are going, what the back of the book still needs, notes you left for later, and questions still open. Whenever you lose your place, come back here.</>
          : <>{BRAND.name} opens here every time you come back to this book. It picks up where you left off: the next thing to write, how your words are going, notes you left for later, questions still open, and what you decided most recently. Whenever you lose your place, come back here.</>}</p>
        <p className="small"><button className="btn link small" style={{ padding: 0 }} onClick={() => setWall(true)}>The Wall Display</button> <span className="muted">puts a few big numbers on the whole screen, to read from across the room.</span></p>
        {wall && <WallDisplay ctx={ctx} onClose={() => setWall(false)} />}
      </header>
      <RoomRemind ctx={ctx} topics={roomTopics(['storylines', 'next', 'promises'], ['chapter', 'next', 'decided'], ['due', 'covered', 'unchecked'])} label="Remind Me, on Where Was I?" />
      <CommonThings ctx={ctx} room="home" />
      <BookMap ctx={ctx} />
      <HolesLine ctx={ctx} />
      <section className="hero" aria-labelledby="next-h">
        <h2 id="next-h" className="muted small" style={{ fontFamily: 'var(--ui)', fontWeight: 400 }}>Next</h2>
        <p className="next">{w.nextAction.text}</p>
        <div className="row">
          <button className="btn write" onClick={() => void write()}>Write</button>
          {w.nextAction.detail && <span className="muted small">{w.nextAction.detail}</span>}
        </div>
      </section>
      <TasksDue ctx={ctx} />

      {w.recoveries.length > 0 && (
        <div className="notice" role="status">
          Unsaved typing was kept for {w.recoveries.map((r: any) => `"${r.title}"`).join(', ')}. Open the {V().scene} to choose which version to keep.
          <div className="row" style={{ marginTop: '0.5rem' }}>{w.recoveries.map((r: any) => <button key={r.scene_id} className="btn small" onClick={() => ctx.openScene(r.scene_id)}>Open "{r.title}"</button>)}</div>
        </div>
      )}

      <Pages storeKey={`home:${ctx.projectId}`} label="Where Was I?" pages={[
        { title: 'Today', filled: true, content: (<>
      {pub ? <IssueDesk ctx={ctx} /> : <BookLine ctx={ctx} />}

      {kind === 'novel' ? <SeedStart ctx={ctx} onPlanted={() => ctx.go('brain')} /> : <PressSeed ctx={ctx} onPlanted={() => ctx.go('setup')} />}

      {nf && <BookDesk ctx={ctx} />}

      <CoachCard ctx={ctx} />

      <DraftingProgress ctx={ctx} />

      {(pub ? !setUp : !ctx.project?.profile?.setup?.configured) && (
        <div className="notice small" style={{ borderLeftColor: 'var(--struct)' }}>
          {pub
            ? <>Whenever you like: tell the program what kind of publication this is, how often it comes out, who it is for and how it reaches them, and it will set its usual lengths and departments.</>
            : nf
            ? <>Whenever you like: tell the program what kind of book this is, who it is for and what they take away, and it will set its usual length and turn on the right tools.</>
            : <>Whenever you like: tell the program what kind of story this is and which methods you use, and it will offer the right tools.</>}{' '}
          <button className="btn link small" onClick={() => ctx.go('setup')}>Set Up This {V().Project}</button>
        </div>
      )}

      {w.lastScene && (
        <section style={{ marginBottom: '2rem' }}>
          <h3>Where You Stopped</h3>
          <p className="small muted">{w.lastScene.chapter}, {w.lastScene.title}</p>
          {w.lastScene.tail ? <blockquote className="tail">{w.lastScene.tail}</blockquote> : <p className="muted">This {V().scene} is still blank.</p>}
        </section>
      )}

      <LaterList ctx={ctx} limit={8} />

        </>) },
        { title: LOOSE_ENDS, filled: w.openQuestions.length + w.decisions.length + w.recentCaptures.length + w.openTrail.length + (found?.names.length ?? 0) > 0, content: (<>
      <div className="cols where-cols">
        <section aria-labelledby="wq-h">
          <h3 id="wq-h">Questions Still Open</h3>
          {w.openQuestions.length === 0 ? <p className="muted small">None open.</p> : (
            <ul className="list where-list">{w.openQuestions.map((q: any) => (
              <li key={q.id} className="st" data-s="unanswered">
                <button className="record-link" title={q.body && q.body !== q.title ? q.body : 'Open this question to answer it'} onClick={() => openRecord(q.id)}>{q.title}</button>
              </li>
            ))}</ul>
          )}
        </section>
        <section aria-labelledby="wd-h">
          <h3 id="wd-h">Latest Decisions</h3>
          {w.decisions.length === 0 ? <p className="muted small">No decisions recorded yet.</p> : (
            <ul className="list where-list">{w.decisions.map((d: any) => (
              <li key={d.id} className="st" data-s="established">
                <button className="record-link" title={`Open ${d.element_title}`} onClick={() => openRecord(d.element_id)}>{d.element_title}</button>
                <span className="decision-field">{String(d.label ?? d.field)}</span>
                <span className="decision-value">{String(d.value)}</span>
              </li>
            ))}</ul>
          )}
        </section>
        <section aria-labelledby="wt-h">
          <h3 id="wt-h">Thoughts Waiting to Be Sorted</h3>
          {w.recentCaptures.length === 0 ? <p className="muted small">Nothing waiting. Every thought you saved has a home.</p> : (
            <ul className="list where-list">{w.recentCaptures.map((c: any) => <li key={c.id}><button className="record-link" onClick={() => openRecord(c.id)}>{c.title}</button></li>)}</ul>
          )}
          <button className="btn link small" onClick={() => ctx.go('brain')}>All Questions and Ideas</button>
        </section>
        {w.openTrail.length > 0 && (
          <section aria-labelledby="wdt-h">
            <h3 id="wdt-h">Detours Still Open</h3>
            <p className="small muted">A detour is a time you left the page. It closes when you return to writing, or when you mark it resolved in the Writing Trail.</p>
            <ul className="list where-list">{w.openTrail.slice(0, 5).map((t: any) => <li key={t.id}>{t.reason || 'Stepped away'}</li>)}</ul>
            <button className="btn link small" onClick={() => ctx.go('trail')}>Writing Trail</button>
          </section>
        )}
      </div>
      {found && found.names.length > 0 && (
        <section aria-labelledby="wf-h" className="where-found">
          <h3 id="wf-h">New on Your Pages</h3>
          <p className="small muted">Names on your pages that match no record yet.</p>
          <FoundPanel ctx={ctx} report={found} where="" list />
        </section>
      )}
      </>) },
        { title: 'This Week', filled: !!week && (week.netWords > 0 || week.decisionsMade > 0 || week.scenesTouched > 0), hidden: !week, content: week ? (

          <section aria-labelledby="ww-h">
            <h3 id="ww-h">This Week</h3>
            <ul className="list small">
              <li>{week.netWords.toLocaleString()} new {pub ? '' : 'manuscript '}words</li>
              <li>{week.scenesTouched} {week.scenesTouched === 1 ? V().scene : V().scenes} worked on</li>
              <li>{week.decisionsMade} decision{week.decisionsMade === 1 ? '' : 's'} made</li>
              <li>{week.ideasCaptured} thought{week.ideasCaptured === 1 ? '' : 's'}, question{week.ideasCaptured === 1 ? '' : 's'} or idea{week.ideasCaptured === 1 ? '' : 's'} saved, sorted or not</li>
              <li title="A connection links two records, such as a character to a scene they appear in.">{week.connectionsMade} connection{week.connectionsMade === 1 ? '' : 's'} made between records</li>
              {week.questionsAnswered > 0 && <li>{week.questionsAnswered} question{week.questionsAnswered === 1 ? '' : 's'} answered</li>}
            </ul>
          </section>
        ) : null },
        { title: 'The Shelf', filled: true, content: <ShelfPage ctx={ctx} /> },
      ]} />
    </div></div>
  );
}

/** Where this book stands as a whole: its stage and its draft. */
function BookLine({ ctx }: { ctx: Ctx }) {
  const [stages, setStages] = useState<string[]>([]);
  const [draft, setDraft] = useState<string>('');
  useEffect(() => {
    api.get('/api/stages').then(setStages).catch(() => {});
    api.get(`/api/projects/${ctx.projectId}/drafts`).then((d: any[]) => setDraft(d.find((x) => !x.completed_at)?.name ?? '')).catch(() => {});
  }, [ctx.projectId]);
  const stage = ctx.project?.profile?.stage ?? '';
  return (
    <div className="bookline" role="group" aria-label="This Book">
      <div className="row small">
        <label className="row">Stage
          <select value={stage} onChange={(e) => void api.put(`/api/projects/${ctx.projectId}/stage`, { stage: e.target.value }).then((s: any) => { setDraft(s.draft.name); return ctx.refreshProject(); })} style={{ width: 'auto' }}>
            <option value="" disabled>Choose a Stage</option>
            {[...new Set([...(stage ? [stage] : []), ...stages])].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {draft && <span className="bookline-draft">Draft: <strong>{draft}</strong></span>}
        <button className="btn link small" onClick={() => ctx.go('drafts')}>Drafts</button>
      </div>
      <p className="small muted bookline-hint">The stage is what you are doing with the book now. The draft is which full pass of the manuscript you are on.</p>
    </div>
  );
}

/** With The Editor's Desk open and the count turned on: how many plot hole questions wait, with a link. Quiet when none. */
function HolesLine({ ctx }: { ctx: Ctx }) {
  const d = ctx.settings.editorsDesk; const on = !!d?.open && d.plotHoles !== false && d.onHome !== false;
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { if (on) api.get(`/api/projects/${ctx.projectId}/holes`).then((h: { count: number }) => setN(h.count)).catch(() => setN(null)); }, [ctx.projectId, on]);
  if (!on || !n) return null;
  return <p className="holes-line small"><strong>Plot Holes:</strong> {n === 1 ? 'one question waits' : `${n.toLocaleString()} questions wait`} at The Editor's Desk. <button className="btn link small" onClick={() => ctx.go('desk')}>Open The Editor's Desk</button></p>;
}
