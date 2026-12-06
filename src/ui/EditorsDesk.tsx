import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { V } from './vocab';
import { findOnOpen } from './flush';
import { HAS_AI } from '../edition';
import { clockTime } from './clock';
import { download, SavedNote, type Saved } from './FilesView';

// The Editor's Desk: the revising side of the program, beside The Writing Room. It is on the menu only when she
// opens it in Settings. Plot Holes is its first page: every place the story may not add up yet, as questions.

interface Link { id: string; title: string; sceneId: string | null }
interface Hole { key: string; group: string; kind: string; question: string; why: string; links: Link[]; sceneId: string | null; noteId?: string }
interface Holes { groups: { name: string; items: Hole[] }[]; later: Hole[]; count: number; boardAt: string | null }

const openRecord = (ctx: Ctx, id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
const count = (n: number, one: string, many: string) => `${n === 0 ? 'No' : n === 1 ? 'One' : n.toLocaleString()} ${n === 1 ? one : many}`;

type DeskPage = 'holes' | 'self' | 'readers' | 'facts';
const DESK_PAGES: [DeskPage, string][] = [['holes', 'Plot Holes'], ['self', 'Self-Editing'], ['readers', 'Beta Readers']];
// A publication checks facts before an issue goes out, where a novel looks for plot holes.
const PUB_PAGES: [DeskPage, string][] = [['facts', 'Fact-Check'], ['self', 'Self-Editing'], ['readers', 'Beta Readers']];

export function EditorsDesk({ ctx }: { ctx: Ctx }) {
  const holesOn = ctx.settings.editorsDesk?.plotHoles !== false;
  const selfOn = ctx.settings.editorsDesk?.selfEdit !== false;
  const pub = V().kind === 'publication';
  const pages = pub ? PUB_PAGES : DESK_PAGES;
  const [pageKey0, setPageKey] = useState<DeskPage>(() => { try { return (sessionStorage.getItem('ns-desk-page') as DeskPage) || 'holes'; } catch { return 'holes'; } });
  const pageKey: DeskPage = pages.some(([k]) => k === pageKey0) ? pageKey0 : pages[0]![0];
  const turn = (k: DeskPage) => { setPageKey(k); try { sessionStorage.setItem('ns-desk-page', k); } catch { /* ignore */ } };
  const readersOn = ctx.settings.editorsDesk?.betaReaders !== false;
  const on = (k: DeskPage) => (k === 'facts' ? true : k === 'holes' ? holesOn : k === 'self' ? selfOn : readersOn);
  const offNote = (name: string) => <p className="muted">{name} is turned off for this {V().project}. Turn it on in <button className="btn link" onClick={() => ctx.go('settings')}>Settings</button>, page 3.</p>;
  return (
    <div className="scroll"><div className="content editors-desk">
      <h1>The Editor's Desk</h1>
      <p className="lead muted desk-lead">For revising: the place to edit, tighten and find what doesn't add up yet.</p>
      <nav className="desk-tabs" aria-label="The Editor's Desk">
        {pages.map(([k, name]) => <button key={k} className="desk-tab" aria-current={pageKey === k ? 'page' : undefined} onClick={() => turn(k)}>{name}</button>)}
      </nav>
      {pageKey === 'holes' && (on('holes') ? <PlotHoles ctx={ctx} /> : offNote('Plot Holes'))}
      {pageKey === 'facts' && <FactCheckAll ctx={ctx} />}
      {pageKey === 'self' && (on('self') ? <SelfEditing ctx={ctx} /> : offNote('Self-Editing'))}
      {pageKey === 'readers' && (on('readers') ? <BetaReaders ctx={ctx} /> : offNote('Beta Readers'))}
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
  const [looking, setLooking] = useState(false);
  async function askBoard() {
    setLooking(true); setError('');
    try { setH(await api.post(`/api/projects/${ctx.projectId}/holes/ask`, {})); } catch (e) { setError((e as Error).message); }
    setLooking(false);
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
      {h.groups.filter((g) => g.name !== 'From the Sounding Board').map((g) => (
        <section key={g.name} className="desk-group">
          <h2>{g.name}</h2>
          <ul className="holes">
            {g.items.map((hole) => <HoleItem key={hole.key} ctx={ctx} hole={hole} open={open === hole.key} onToggle={() => setOpen(open === hole.key ? null : hole.key)} onAnswer={answer} />)}
          </ul>
        </section>
      ))}
      {(HAS_AI || h.groups.some((g) => g.name === 'From the Sounding Board')) && (
        <section className="desk-group" aria-label="From the Sounding Board">
          <h2>From the Sounding Board</h2>
          <p className="small muted desk-board-note">The checks above follow rules: they find what your Story Brain records. The Sounding Board reads the whole story the way a reader would, for a character acting without a reason, a cause with no effect, or anything else a careful reader might stumble on. It looks only when you ask.</p>
          {(() => { const g = h.groups.find((x) => x.name === 'From the Sounding Board'); return g ? (
            <ul className="holes">{g.items.map((hole) => <HoleItem key={hole.key} ctx={ctx} hole={hole} open={open === hole.key} onToggle={() => setOpen(open === hole.key ? null : hole.key)} onAnswer={answer} />)}</ul>
          ) : h.boardAt ? <p className="small">Nothing open from its last look.</p> : null; })()}
          {HAS_AI && <p className="row desk-board-ask"><button className="btn small" disabled={looking} onClick={() => void askBoard()}>{looking ? 'Reading Your Story…' : h.boardAt ? 'Ask It to Look Again' : 'Ask the Sounding Board to Look'}</button>{h.boardAt && <span className="small faint">Last looked {new Date(h.boardAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} at {clockTime(new Date(h.boardAt))}.</span>}</p>}
        </section>
      )}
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

interface Note { id: string; scene_id: string; reader: string; quote: string; body: string; file: string; state: 'new' | 'kept' | 'done'; created_at: string }
interface Inbox { readers: string[]; open: number; scenes: { sceneId: string; title: string; chapter: number; readers: string[]; notes: Note[] }[] }
const words = (n: number) => (n === 1 ? 'One' : n === 2 ? 'Two' : n === 3 ? 'Three' : n === 4 ? 'Four' : n === 5 ? 'Five' : n.toLocaleString());
const BETA_COPY = { format: 'docx', manuscript: true, sections: [], includePrivate: false, includeExamples: false, chapterHeading: 'number_title', options: { manuscriptFormat: false, titlePage: true, sceneTitles: false, chapterOnNewPage: true } };

/** The Beta Reader Inbox: readers' Word comments, each on the scene it is about. */
function BetaReaders({ ctx }: { ctx: Ctx }) {
  const [box, setBox] = useState<Inbox | null>(null);
  const [reader, setReader] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ r: any; saved: Saved } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const focusScene = (() => { try { return sessionStorage.getItem('ns-readers-scene'); } catch { return null; } })();
  const load = () => api.get(`/api/projects/${ctx.projectId}/readers`).then(setBox).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (box && focusScene) { document.getElementById(`readers-${focusScene}`)?.scrollIntoView({ block: 'start' }); try { sessionStorage.removeItem('ns-readers-scene'); } catch { /* ignore */ } } }, [box, focusScene]);
  async function makeCopy() {
    setBusy(true); setError('');
    try { const r = await api.post(`/api/projects/${ctx.projectId}/export`, BETA_COPY); setMade({ r, saved: await download(r) }); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function bringBack(file: File) {
    setBusy(true); setError(''); setMsg('');
    try {
      const buf = new Uint8Array(await file.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const r = await api.post(`/api/projects/${ctx.projectId}/readers/import`, { name: file.name, data: btoa(bin), reader: reader.trim() || undefined });
      setMsg(r.added === 0 ? (r.again ? 'Those notes are already here.' : 'No notes came in.') : `${words(r.added)} ${r.added === 1 ? 'note' : 'notes'} from ${r.readers.join(' and ')}, on ${r.scenes === 1 ? 'one scene' : `${r.scenes} scenes`}.${r.again ? ` ${r.again} already here were left as they were.` : ''}${r.missing ? ` ${r.missing} on scenes no longer in the book were left out.` : ''}`);
      setReader(''); await load();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function setState(n: Note, state: Note['state']) { try { await api.put(`/api/reader-notes/${n.id}`, { state }); await load(); } catch (e) { setError((e as Error).message); } }
  const show = (n: Note) => { findOnOpen(n.quote.slice(0, 48), 0); ctx.openScene(n.scene_id); };
  const done = box ? box.scenes.flatMap((s) => s.notes.filter((n) => n.state === 'done')) : [];
  return (
    <section aria-label="Beta Readers">
      <p className="muted desk-intro">Send readers a copy of your book in Word. They comment on the passages that moved them, lost them or made them laugh, and send it back. Each comment lands here, on the scene it is about.</p>
      <div className="readers-steps">
        <div>
          <h2>Send Readers a Copy</h2>
          <p className="small muted">A Word file of your story, with nothing private and no planning notes. Each scene carries a hidden marker, so comments find their way home.</p>
          <button className="btn" disabled={busy} onClick={() => void makeCopy()}>Make a Beta Reader Copy</button>
          {made && <SavedNote saved={made.saved} onAgain={() => void download(made.r).then((saved) => setMade({ ...made, saved }))} />}
        </div>
        <div>
          <h2>Bring Back a Reader's Copy</h2>
          <p className="small muted">The Word file a reader sent back, with their comments in it.</p>
          <label className="field"><span>Reader's Name <span className="faint">(optional: Word's own name for the reader is used otherwise)</span></span><input type="text" value={reader} onChange={(e) => setReader(e.target.value)} /></label>
          <label className="btn write readers-file">Choose the Reader's File<input type="file" accept=".docx" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void bringBack(f); }} /></label>
        </div>
      </div>
      {msg && <div className="notice" role="status">{msg}</div>}
      {error && <div className="notice error" role="alert">{error}</div>}
      {!box ? <p className="muted">Gathering…</p> : box.scenes.length === 0 ? (
        <div className="desk-clear"><p><strong>No reader notes yet.</strong> When a reader's copy comes back, their comments appear here, scene by scene, in book order.</p></div>
      ) : (<>
        <p className="small faint">{box.open === 0 ? 'Every note is dealt with.' : `${words(box.open)} ${box.open === 1 ? 'note' : 'notes'} open, from ${box.readers.join(', ')}.`}</p>
        {box.scenes.map((s) => {
          const open = s.notes.filter((n) => n.state !== 'done');
          if (!open.length) return null;
          const who = [...new Set(open.map((n) => n.reader))];
          return (
            <section key={s.sceneId} id={`readers-${s.sceneId}`} className="desk-group readers-scene" aria-label={`Chapter ${s.chapter}, ${s.title}`}>
              <h2>Chapter {s.chapter}, {s.title} <span className="self-count">{who.length === 1 ? `${who[0]} left a note` : `${words(who.length)} readers left notes`}</span></h2>
              <ul className="holes">
                {open.map((n) => (
                  <li key={n.id} className="hole open reader-note">
                    {n.quote && <blockquote className="reader-quote">{n.quote}</blockquote>}
                    <p className="reader-body"><strong>{n.reader}:</strong> {n.body}</p>
                    <div className="row hole-acts">
                      <button className="btn write small" onClick={() => show(n)}>Show Me on the Page</button>
                      {n.state !== 'kept' && <button className="btn small" onClick={() => void setState(n, 'kept')}>Keep It</button>}
                      <button className="btn small" onClick={() => void setState(n, 'done')}>I've Dealt With It</button>
                    </div>
                    {n.state === 'kept' && <p className="small faint">Kept for later.</p>}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {done.length > 0 && (
          <section className="desk-group">
            <button className="btn link" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{words(done.length)} {done.length === 1 ? 'note' : 'notes'} dealt with</button>
            {showDone && <ul className="holes later">{done.map((n) => <li key={n.id}><div className="hole-q">{n.reader}: {n.body}</div><div className="hole-meta small"><button className="btn link small" onClick={() => void setState(n, 'new')}>Bring It Back</button></div></li>)}</ul>}
          </section>
        )}
      </>)}
    </section>
  );
}

/** Above the page in the Writing Room: readers left notes on this scene. Quiet while the door is closed. */
export function ReaderLine({ ctx, sceneId }: { ctx: Ctx; sceneId: string }) {
  const [r, setR] = useState<{ readers: string[]; notes: unknown[] } | null>(null);
  useEffect(() => { setR(null); api.get(`/api/scenes/${sceneId}/readers`).then(setR).catch(() => {}); }, [sceneId]);
  if (!r || !r.notes.length) return null;
  const who = r.readers.length === 1 ? `${r.readers[0]} left ${r.notes.length === 1 ? 'a note' : `${r.notes.length} notes`} on this scene.` : `${words(r.readers.length)} readers left notes on this scene: ${r.readers.join(', ')}.`;
  return (
    <div className="reader-line small" role="note">{who} <button className="btn link small" onClick={() => { try { sessionStorage.setItem('ns-desk-page', 'readers'); sessionStorage.setItem('ns-readers-scene', sceneId); } catch { /* ignore */ } ctx.go('desk'); }}>Open Their Notes</button></div>
  );
}

/** Fact-Check, for a publication: everything still unchecked in every issue not yet sent, issue by issue. */
function FactCheckAll({ ctx }: { ctx: Ctx }) {
  const [rows, setRows] = useState<{ id: string; title: string; date: string; items: any[] }[] | null>(null);
  useEffect(() => {
    api.get(`/api/projects/${ctx.projectId}/calendar`).then(async (c: any) => {
      const open = c.issues.filter((i: any) => i.status !== 'sent');
      setRows(await Promise.all(open.map(async (i: any) => ({ id: i.id, title: i.title, date: i.date, items: (await api.get(`/api/chapters/${i.id}/fact-check`)).items }))));
    }).catch(() => setRows([]));
  }, [ctx.projectId]);
  const label: Record<string, string> = { claim: 'Fact to Check', quote: 'Quote', link: 'Link', source: 'Off the Record' };
  if (!rows) return <p className="muted">Gathering what is still unchecked.</p>;
  const total = rows.reduce((n, r) => n + r.items.length, 0);
  return (
    <section aria-label="Fact-Check">
      <p className="desk-lead">Every fact, quote and link not yet checked, in every issue that has not gone out, with what to do about each. They come from each piece's Article Card, on its Sources and Facts tab; mark them checked there.</p>
      {total === 0 ? <p className="muted">Nothing waits. Every fact, quote and link listed on your Article Cards is checked.</p> : rows.filter((r) => r.items.length).map((r) => (
        <section key={r.id} className="desk-group" aria-label={r.title}>
          <h2>{r.title}{r.date ? <span className="small muted"> {new Date(`${r.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}</span> : null}</h2>
          <ul className="list">{r.items.map((x: any, i: number) => (
            <li key={i}><strong>{label[x.kind] ?? x.kind}</strong> in <button className="btn link small" onClick={() => ctx.openScene(x.sceneId)}>{x.piece}</button>: {x.text}<div className="small muted">{x.why}</div></li>
          ))}</ul>
        </section>
      ))}
    </section>
  );
}
