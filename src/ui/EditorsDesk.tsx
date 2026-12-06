import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// The Editor's Desk: the revising side of the program, beside The Writing Room. It is on the menu only when she
// opens it in Settings. Plot Holes is its first page: every place the story may not add up yet, as questions.

interface Link { id: string; title: string; sceneId: string | null }
interface Hole { key: string; group: string; kind: string; question: string; why: string; links: Link[]; sceneId: string | null; noteId?: string }
interface Holes { groups: { name: string; items: Hole[] }[]; later: Hole[]; count: number }

const openRecord = (ctx: Ctx, id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
const count = (n: number, one: string, many: string) => `${n === 0 ? 'No' : n === 1 ? 'One' : n.toLocaleString()} ${n === 1 ? one : many}`;

export function EditorsDesk({ ctx }: { ctx: Ctx }) {
  const holesOn = ctx.settings.editorsDesk?.plotHoles !== false;
  return (
    <div className="scroll"><div className="content editors-desk">
      <h1>The Editor's Desk</h1>
      <p className="lead muted desk-lead">For revising: the place to edit, tighten and find what doesn't add up yet.</p>
      <nav className="desk-tabs" aria-label="The Editor's Desk"><span aria-current="page">Plot Holes</span></nav>
      {holesOn ? <PlotHoles ctx={ctx} /> : (
        <p className="muted">Plot Holes is turned off for this novel. Turn it on in <button className="btn link" onClick={() => ctx.go('settings')}>Settings</button>, page 3.</p>
      )}
    </div></div>
  );
}

function PlotHoles({ ctx }: { ctx: Ctx }) {
  const [h, setH] = useState<Holes | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showLater, setShowLater] = useState(false);
  const [error, setError] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/holes`).then((x: Holes) => { setH(x); setOpen((o) => o ?? x.groups[0]?.items[0]?.key ?? null); }).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function answer(hole: Hole, status: 'intentional' | 'deferred' | 'resolved') {
    try { await api.post(`/api/projects/${ctx.projectId}/review/respond`, { key: hole.key, status, text: hole.question }); setOpen(null); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function bringBack(hole: Hole) {
    try { await api.del(`/api/finding-notes/${hole.noteId}`); await load(); } catch (e) { setError((e as Error).message); }
  }

  if (error) return <div className="notice error" role="alert">{error}</div>;
  if (!h) return <p className="muted">Reading your story…</p>;
  return (
    <section aria-label="Plot Holes">
      <p className="muted desk-intro">Every place your story may not add up yet. These are questions, never verdicts. A hole you meant is a mystery, and you say so with <strong>It's Intentional</strong>.</p>
      <p className="small faint">Gathered from your Story Brain and your pages just now. {count(h.count, 'question', 'questions')}.</p>
      {h.count === 0 && (
        <div className="desk-clear">
          <p><strong>Nothing to ask right now.</strong> Every setup you marked has its payoff, no one knows something before they learn it, and every thread you are following is still moving.</p>
          <p className="small muted">The Desk reads what your Story Brain and pages record. As you mark clues, secrets, storylines and scene times, it has more to read.</p>
        </div>
      )}
      {h.groups.map((g) => (
        <section key={g.name} className="desk-group">
          <h2>{g.name}</h2>
          <ul className="holes">
            {g.items.map((hole) => <HoleItem key={hole.key} ctx={ctx} hole={hole} open={open === hole.key} onToggle={() => setOpen(open === hole.key ? null : hole.key)} onAnswer={answer} />)}
          </ul>
        </section>
      ))}
      {h.later.length > 0 && (
        <section className="desk-group">
          <button className="btn link" aria-expanded={showLater} onClick={() => setShowLater(!showLater)}>{count(h.later.length, 'question', 'questions')} set aside for now</button>
          {showLater && (
            <ul className="holes later">
              {h.later.map((hole) => (
                <li key={hole.key}>
                  <div className="hole-q">{hole.question}</div>
                  <div className="hole-meta small"><span className="faint">{hole.kind}</span><button className="btn link small" onClick={() => void bringBack(hole)}>Bring It Back</button></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}

function HoleItem({ ctx, hole, open, onToggle, onAnswer }: { ctx: Ctx; hole: Hole; open: boolean; onToggle: () => void; onAnswer: (h: Hole, s: 'intentional' | 'deferred' | 'resolved') => void }) {
  return (
    <li className={open ? 'hole open' : 'hole'}>
      <button className="hole-q" aria-expanded={open} onClick={onToggle}>{hole.question}</button>
      <div className="hole-meta small">
        <span className="faint">{hole.kind}</span>
        {hole.links.map((l) => <button key={l.id} className="btn link small" onClick={() => (l.sceneId ? ctx.openScene(l.sceneId) : openRecord(ctx, l.id))}>{l.title}</button>)}
      </div>
      {open && (<>
        <p className="hole-why">{hole.why}</p>
        <div className="row hole-acts">
          {hole.sceneId
            ? <button className="btn write small" onClick={() => ctx.openScene(hole.sceneId!)}>Show Me on the Page</button>
            : hole.links[0] && <button className="btn write small" onClick={() => openRecord(ctx, hole.links[0]!.id)}>Open in Story Brain</button>}
          <button className="btn small" onClick={() => onAnswer(hole, 'intentional')}>It's Intentional</button>
          <button className="btn small" onClick={() => onAnswer(hole, 'deferred')}>Not Now</button>
          <button className="btn small" onClick={() => onAnswer(hole, 'resolved')}>I've Dealt With It</button>
        </div>
      </>)}
    </li>
  );
}
