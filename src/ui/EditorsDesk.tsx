import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { findOnOpen } from './flush';

// The Editor's Desk: the revising side of the program, beside The Writing Room. It is on the menu only when she
// opens it in Settings. Plot Holes is its first page: every place the story may not add up yet, as questions.

interface Link { id: string; title: string; sceneId: string | null }
interface Hole { key: string; group: string; kind: string; question: string; why: string; links: Link[]; sceneId: string | null; noteId?: string }
interface Holes { groups: { name: string; items: Hole[] }[]; later: Hole[]; count: number }

const openRecord = (ctx: Ctx, id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
const count = (n: number, one: string, many: string) => `${n === 0 ? 'No' : n === 1 ? 'One' : n.toLocaleString()} ${n === 1 ? one : many}`;

type DeskPage = 'holes' | 'self';
const DESK_PAGES: [DeskPage, string][] = [['holes', 'Plot Holes'], ['self', 'Self-Editing']];

export function EditorsDesk({ ctx }: { ctx: Ctx }) {
  const holesOn = ctx.settings.editorsDesk?.plotHoles !== false;
  const selfOn = ctx.settings.editorsDesk?.selfEdit !== false;
  const [pageKey, setPageKey] = useState<DeskPage>(() => { try { return (sessionStorage.getItem('ns-desk-page') as DeskPage) || 'holes'; } catch { return 'holes'; } });
  const turn = (k: DeskPage) => { setPageKey(k); try { sessionStorage.setItem('ns-desk-page', k); } catch { /* ignore */ } };
  const on = (k: DeskPage) => (k === 'holes' ? holesOn : selfOn);
  const offNote = (name: string) => <p className="muted">{name} is turned off for this novel. Turn it on in <button className="btn link" onClick={() => ctx.go('settings')}>Settings</button>, page 3.</p>;
  return (
    <div className="scroll"><div className="content editors-desk">
      <h1>The Editor's Desk</h1>
      <p className="lead muted desk-lead">For revising: the place to edit, tighten and find what doesn't add up yet.</p>
      <nav className="desk-tabs" aria-label="The Editor's Desk">
        {DESK_PAGES.map(([k, name]) => <button key={k} className="desk-tab" aria-current={pageKey === k ? 'page' : undefined} onClick={() => turn(k)}>{name}</button>)}
      </nav>
      {pageKey === 'holes' && (on('holes') ? <PlotHoles ctx={ctx} /> : offNote('Plot Holes'))}
      {pageKey === 'self' && (on('self') ? <SelfEditing ctx={ctx} /> : offNote('Self-Editing'))}
    </div></div>
  );
}

interface Check { key: string; name: string; teach: string; count: number; per1000: number; top: { label: string; why?: string; count: number; scenes: number }[]; scenes: { id: string; title: string; chapter: number; count: number; items: { label: string; count: number; first: string; nth: number }[] }[] }
interface Pass { words: number; checks: Check[]; chapters: { id: string; number: number; title: string }[] }

/** The self-editing pass: her own words counted, so she can see her habits. Things to look at, never rules. */
function SelfEditing({ ctx }: { ctx: Ctx }) {
  const [chapter, setChapter] = useState('');
  const [r, setR] = useState<Pass | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setR(null);
    api.get(`/api/projects/${ctx.projectId}/self-edit${chapter ? `?chapter=${encodeURIComponent(chapter)}` : ''}`).then((x: Pass) => { setR(x); setError(''); }).catch((e) => setError(e.message));
  }, [ctx.projectId, chapter]);
  const show = (sceneId: string, phrase: string, nth: number) => { findOnOpen(phrase, nth); ctx.openScene(sceneId); };
  const chName = (c: { number: number; title: string }) => (c.title && !/^chapter\s+\d+$/i.test(c.title) ? `Chapter ${c.number}: ${c.title}` : `Chapter ${c.number}`);
  if (error) return <div className="notice error" role="alert">{error}</div>;
  return (
    <section aria-label="Self-Editing">
      <p className="muted desk-intro">Your own words, counted, so you can see your habits. Each is a place to look, never a rule: an adverb can be exactly right, and a long sentence can be the best one in the chapter.</p>
      <div className="row self-scope">
        <label className="row small">Read <select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label="Which Part to Read">
          <option value="">The Whole Book</option>
          {(r?.chapters ?? []).map((c) => <option key={c.id} value={c.id}>{chName(c)}</option>)}
        </select></label>
        {r && <span className="small faint">{r.words.toLocaleString()} words read just now.</span>}
      </div>
      {!r ? <p className="muted">Reading your pages…</p> : r.words === 0 ? (
        <div className="desk-clear"><p><strong>No pages to read yet.</strong> Self-Editing counts the words you have written. Come back when a chapter is on the page.</p></div>
      ) : r.checks.map((c) => (
        <section key={c.key} className="desk-group self-check" aria-label={c.name}>
          <h2>{c.name} <span className="self-count">{c.count === 0 ? 'none' : `${c.count.toLocaleString()}, about ${c.per1000} in every 1,000 words`}</span></h2>
          <p className="small muted self-teach">{c.teach}</p>
          {c.count > 0 && (<>
            <ul className="self-top" aria-label={`Most often: ${c.name}`}>
              {c.top.map((t) => <li key={t.label} title={t.why}><span className="self-word">{t.label}</span> <span className="faint">{t.count}</span></li>)}
            </ul>
            {c.top.some((t) => t.why) && <ul className="small self-whys">{c.top.filter((t) => t.why).map((t) => <li key={t.label}><strong>{t.label}.</strong> {t.why}</li>)}</ul>}
            <button className="btn link small" aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)}>{open === c.key ? 'Hide the Scenes' : `Where They Gather (${c.scenes.length === 1 ? 'one scene' : `${c.scenes.length} scenes`})`}</button>
            {open === c.key && (
              <ul className="holes self-scenes">
                {c.scenes.map((sc) => (
                  <li key={sc.id} className="hole open">
                    <div className="hole-q self-scene">Chapter {sc.chapter}, {sc.title} <span className="faint small">{sc.count}</span></div>
                    <div className="row self-items">
                      {sc.items.map((it, i) => <button key={i} className="btn link small" onClick={() => show(sc.id, it.first, it.nth)} title="Show Me on the Page">{it.label}{it.count > 1 ? ` (${it.count})` : ''}</button>)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>)}
        </section>
      ))}
    </section>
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
