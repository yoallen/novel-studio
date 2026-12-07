// The Story Brain: one trusted place where the story lives. Kinds on the left, the chosen record in the middle;
// questions and ideas keep their own spaces. Developer Guide: "The Story Brain".
import { CommonThings } from './HowTo';
import { V } from './vocab';
import { RoomRemind } from './RemindMe';
import { CompanionNovels } from './CompanionNovels';
import { StyleSheetView } from './StyleSheet';
import { MoodBoard } from './MoodBoard';
import { SceneIdeas } from './SceneIdeas';
import { tagWord } from '../core/labels';
import { KIND_LABELS } from '../core/templates';
import { HAS_AI, HAS_CONVERSATIONS, EDITION_ID } from '../edition';

const MOSAIC = EDITION_ID === 'mosaic';
import { Pages } from './Pages';
import { slug } from './Help';
import { KindTeach } from './Teach';
import { worldbuildingOn, WORLD_KINDS } from '../core/catalog';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { ElementPage, Suggestions } from './ElementPage';
import { NotesView } from './NotesView';
import { statusWord, valueText } from './status';
import { RefText } from './RefText';
import { PageOffersList } from './PageOffers';

// The Story Brain: one trusted place where the story lives (R-A-043). Kinds on the left, the chosen
// record in the middle. Questions and ideas keep their own spaces (R-A-047 to R-A-050).
const MAIN = ['character', 'relationship', 'location', 'event', 'clue', 'object', 'storyline', 'theme', 'motif', 'line', 'song', 'scene_idea', 'scene_plan'];
/** One line under a kind's heading where the kind lives partly somewhere else or needs a word of context. */
const KIND_NOTE: Record<string, string> = {
  scene_idea: 'Write as many scene ideas as you like, before they are plans. Each one says where it is headed: Becoming a Scene, Brainstorming, Undecided or Set Aside. When one is ready, make it a scene card.',
  scene_plan: 'Every scene card grows from a scene idea. Scene cards live on the Board in Narrative Zoom, placed on their beats. Each one also has a record here, with everything you know about it.',
  act: "Your book's acts come from its beat sheet and show in Narrative Zoom. An act record here holds notes of your own about one act.",
  sequence: 'A sequence is a run of scenes that works as one movement, such as a chase or a wedding day. Records here hold your notes about them.',
  hidden_move: 'A hidden move is something a character does in secret, offstage, that the reader does not see yet. Only you see these. They also show in Narrative Zoom, under Who knows what, in story order.',
  note: 'Notes that came in from your planning documents: findings, conflicts and reminders, kept word for word. Numbers in them point back to your planning documents.',
};
type Sel = { kind: 'kind'; key: string } | { kind: 'element'; id: string; field?: string } | { kind: 'map' } | { kind: 'suggestions' } | { kind: 'notes' } | { kind: 'series' } | { kind: 'archetypes' } | { kind: 'style' } | { kind: 'mood' } | { kind: 'companions' };

export function StoryBrain({ ctx }: { ctx: Ctx }) {
  const [kinds, setKinds] = useState<any[]>([]);
  const [els, setEls] = useState<any[]>([]);
  const [sel, setSel] = useState<Sel>(() => { try { const s = sessionStorage.getItem('ns-brain-sel'); return s ? JSON.parse(s) : { kind: 'kind', key: 'character' }; } catch { return { kind: 'kind', key: 'character' }; } });
  const [pending, setPending] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [slips, setSlips] = useState<any[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [newKind, setNewKind] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [error, setError] = useState('');
  const [choicesCount, setChoicesCount] = useState<number | null>(null);
  const [summaries, setSummaries] = useState<Record<string, any>>({});
  // Other novels on her shelf she can bring records from (removed ones are not listed).
  const [others, setOthers] = useState<any[]>([]);
  const [bringing, setBringing] = useState(false);
  const [brought, setBrought] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const [k, e, p, sl] = await Promise.all([api.get(`/api/projects/${ctx.projectId}/kinds`), api.get(`/api/projects/${ctx.projectId}/elements`), api.get(`/api/projects/${ctx.projectId}/proposals`), api.get(`/api/projects/${ctx.projectId}/proposed-facts`)]);
      setKinds(k); setEls(e); setPending(p.filter((x: any) => x.status === 'pending' || x.status === 'deferred')); setSlips(sl); setLoaded(true);
      api.get(`/api/projects/${ctx.projectId}/open-decisions`).then((m) => setChoicesCount(m.stillOpen.length + m.choosing.length)).catch(() => {});
    } catch (er) { setError((er as Error).message); }
  }, [ctx.projectId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { api.get('/api/projects').then((ps: any[]) => setOthers(ps.filter((p) => p.id !== ctx.projectId))).catch(() => setOthers([])); }, [ctx.projectId]);
  // What was just brought stays in view on that list only.
  useEffect(() => { if (brought && !(sel.kind === 'kind' && sel.key === brought.kind)) setBrought(null); }, [sel, brought]);
  useEffect(() => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify(sel)); } catch { /* ignore */ } }, [sel]);
  // A line about each record in a list: a few telling fields and how much is decided.
  useEffect(() => { if (sel.kind === 'kind') api.get(`/api/projects/${ctx.projectId}/summaries?kind=${encodeURIComponent(sel.key)}`).then(setSummaries).catch(() => setSummaries({})); }, [sel, els, ctx.projectId]);
  // A record from another book is never shown under this one.
  // A record just made may not be in the list yet, so look again before turning away.
  useEffect(() => {
    if (sel.kind !== 'element' || !els.length || els.some((e) => e.id === sel.id)) return;
    api.get(`/api/projects/${ctx.projectId}/elements`).then((fresh: any[]) => { if (fresh.some((e) => e.id === sel.id)) setEls(fresh); else setSel({ kind: 'kind', key: 'character' }); }).catch(() => setSel({ kind: 'kind', key: 'character' }));
  }, [els, sel, ctx.projectId]);

  const count = (k: string) => els.filter((e) => e.kind === k).length;
  const fromPages = pending.filter((p) => p.target?.from === 'pages');
  const fromTalk = pending.filter((p) => p.target?.from !== 'pages');
  // Guardrails show in the list: the ones for the whole book live nowhere else.
  const hidden = new Set(['arc', 'question', 'idea', 'thought', 'interview']);
  const world = worldbuildingOn(ctx.project?.profile?.setup);
  // Worldbuilding kinds appear only when worldbuilding is on for this book (or it already has some).
  // A publication keeps people, places, events, research and themes in front; plot kinds wait under Show Every Kind.
  const pub = V().kind === 'publication';
  // A publication's characters are the real people it writes about.
  const kl = (key: string) => (pub && key === 'character' ? { label: 'Person', plural: 'People' } : kindLabel(key));
  const main = pub ? ['character', 'location', 'event', 'research', 'theme'] : MAIN;
  const usual = (k: any) => main.includes(k.key) || (!pub && world && WORLD_KINDS.includes(k.key)) || k.custom || count(k.key) > 0;
  const visibleKinds = kinds.filter((k) => !hidden.has(k.key) && usual(k));
  const moreKinds = kinds.filter((k) => !hidden.has(k.key) && !usual(k) && !WORLD_KINDS.includes(k.key));
  const kindLabel = (key: string) => kinds.find((k) => k.key === key);

  async function addElement(e: React.FormEvent) {
    e.preventDefault();
    if (sel.kind !== 'kind' || !newTitle.trim()) return;
    try { const el = await api.post(`/api/projects/${ctx.projectId}/elements`, { kind: sel.key, title: newTitle }); setNewTitle(''); await load(); setSel({ kind: 'element', id: el.id }); }
    catch (er) { setError((er as Error).message); }
  }
  async function addKind(e: React.FormEvent) {
    e.preventDefault();
    if (!newKind.trim()) return;
    try { const k = await api.post(`/api/projects/${ctx.projectId}/kinds`, { label: newKind }); setNewKind(''); await load(); setSel({ kind: 'kind', key: k.key }); }
    catch (er) { setError((er as Error).message); }
  }

  return (
    <div className="desk no-panel" style={{ gridTemplateColumns: '260px minmax(0, 1fr)' }}>
      <aside className="binder contents" aria-label="Story Brain Sections">
        <button className="scene-row" aria-current={sel.kind === 'notes' ? 'true' : undefined} onClick={() => setSel({ kind: 'notes' })}>Questions and Ideas<span className="wc">{count('question') + count('idea') + count('thought')}</span></button>
        <button className="scene-row" aria-current={sel.kind === 'map' ? 'true' : undefined} onClick={() => setSel({ kind: 'map' })}>Choices Ahead{choicesCount != null && <span className="wc">{choicesCount}</span>}</button>
        <button className="scene-row" aria-current={sel.kind === 'suggestions' ? 'true' : undefined} onClick={() => setSel({ kind: 'suggestions' })}>Suggestions Waiting<span className="wc">{pending.length + slips.length}</span></button>
        {!pub && <button className="scene-row" aria-current={sel.kind === 'archetypes' ? 'true' : undefined} onClick={() => setSel({ kind: 'archetypes' })}>Archetypes</button>}
        {!pub && <button className="scene-row" aria-current={sel.kind === 'series' ? 'true' : undefined} onClick={() => setSel({ kind: 'series' })}>Series Memory</button>}
        {!pub && <button className="scene-row" aria-current={sel.kind === 'companions' ? 'true' : undefined} onClick={() => setSel({ kind: 'companions' })}>Companion Novels</button>}
        <button className="scene-row" aria-current={sel.kind === 'style' ? 'true' : undefined} onClick={() => setSel({ kind: 'style' })}>Style Sheet</button>
        <button className="scene-row" aria-current={sel.kind === 'mood' ? 'true' : undefined} onClick={() => setSel({ kind: 'mood' })}>Mood Board</button>
        <div className="section" />
        {visibleKinds.map((k) => (
          <button key={k.key} className="scene-row" aria-current={sel.kind === 'kind' && sel.key === k.key ? 'true' : undefined}
            // The story world is one record: open it straight away rather than a list of one.
            onClick={() => { const only = els.filter((e) => e.kind === k.key); setSel(k.key === 'storyworld' && only.length === 1 ? { kind: 'element', id: only[0].id } : { kind: 'kind', key: k.key }); }}>{pub && k.key === 'character' ? 'People' : k.plural}<span className="wc">{count(k.key)}</span></button>
        ))}
        {showAll && moreKinds.length > 0 && (<>
          <div className="binder-subhead">More Kinds You Can Use</div>
          {moreKinds.map((k) => (
            <button key={k.key} className="scene-row" aria-current={sel.kind === 'kind' && sel.key === k.key ? 'true' : undefined} onClick={() => setSel({ kind: 'kind', key: k.key })}>{k.plural}<span className="wc">{count(k.key)}</span></button>
          ))}
        </>)}
        {moreKinds.length > 0 && <button className="btn link small" onClick={() => setShowAll((s) => !s)}>{showAll ? 'Show Fewer Kinds' : 'Show Every Kind'}</button>}
        <form onSubmit={addKind} className="section">
          <label className="field"><span>Add Your Own Kind</span><input type="text" value={newKind} onChange={(e) => setNewKind(e.target.value)} placeholder="For example: Running gag" /></label>
          <button className="btn small" type="submit">Add Kind</button>
        </form>
      </aside>
      <div className="pagewrap"><div className="content" style={{ maxWidth: 920 }}>
        <RoomRemind ctx={ctx} topics={['characters', 'names', 'decided']} label="Remind Me, in the Story Brain" />
        <CommonThings ctx={ctx} room="brain" />
        {error && <div className="notice error" role="alert">{error}</div>}
        {sel.kind === 'notes' && <NotesView ctx={ctx} embedded onOpen={(id) => setSel({ kind: 'element', id })} />}
        {sel.kind === 'archetypes' && <ArchetypesView ctx={ctx} onOpen={(id) => setSel({ kind: 'element', id })} onKept={() => void load()} />}
        {sel.kind === 'style' && <StyleSheetView ctx={ctx} />}
        {sel.kind === 'companions' && <CompanionNovels ctx={ctx} />}
        {sel.kind === 'mood' && <MoodBoard ctx={ctx} onOpen={(id) => setSel({ kind: 'element', id })} />}
        {sel.kind === 'series' && <SeriesView ctx={ctx} onOpen={(id) => setSel({ kind: 'element', id })} onBrought={() => void load()} />}
        {sel.kind === 'map' && <ChoicesAhead ctx={ctx} onOpen={(id) => setSel({ kind: 'element', id })} onNotes={() => setSel({ kind: 'notes' })} />}
        {sel.kind === 'suggestions' && (<>
          <h1>Suggestions Waiting</h1>
          <p className="muted">A suggestion is an idea someone else offered: {HAS_AI ? 'the Sounding Board, or a chat or document you brought in' : 'a document you brought in'}. Nothing here is part of your story until you accept it. Accept it as decided or as still developing, keep it waiting with "Not Yet", or say no.</p>
          {loaded && <Pages storeKey={`suggest:${ctx.projectId}`} label="Suggestions Waiting" startAtFilled pages={[
            ...(HAS_AI ? [{ title: `From Your Pages (${fromPages.length})`, filled: fromPages.length > 0, content: (<>
          <p className="muted small">What the Sounding Board found on pages you wrote. Each one shows the words it came from.</p>
          <PageOffersList ctx={ctx} items={fromPages} onDone={() => void load()} />
            </>) }, { title: `From the Sounding Board (${fromTalk.length})`, filled: fromTalk.length > 0, content: (<>
          {fromTalk.length === 0 ? <p className="muted small">None waiting.</p> : <Suggestions ctx={ctx} items={fromTalk} onDone={() => void load()} />}
            </>) }] : []),
            { title: `From Your Planning Documents (${slips.length})`, filled: slips.length > 0, content: (<>
          <p className="muted small">These came in marked as suggestions ("Here's a suggestion") in {HAS_CONVERSATIONS ? 'a document or chat' : 'a document'} you brought in. Each sits on its record as a slip.</p>
          {slips.length === 0 ? <p className="muted small">None waiting.</p> : (
            <ul className="list">
              {slips.map((x) => (
                <li key={x.id}>
                  <div className="st" data-s="proposed" style={{ whiteSpace: 'pre-wrap' }}>{valueText(x.value)}</div>
                  <div className="small faint">For <button className="btn link small" onClick={() => setSel({ kind: 'element', id: x.element_id })}>{x.element_title}</button>, {String(x.field).replace(/^x_/, '').replace(/_/g, ' ')}{x.speaker_name ? `, from ${x.speaker_name}` : ''}</div>
                  <div className="row" style={{ marginTop: '0.3rem' }}>
                    <button className="btn small" onClick={() => void api.post(`/api/statements/${x.id}/status`, { status: 'established', replaceCurrent: true }).then(load)}>Accept as {statusWord(ctx.settings, 'established')}</button>
                    <button className="btn small" onClick={() => void api.post(`/api/statements/${x.id}/status`, { status: 'developing' }).then(load)}>{MOSAIC ? "I'll Think About It" : <>Accept as {statusWord(ctx.settings, 'developing')}</>}</button>
                    <button className="btn small" onClick={() => void api.post(`/api/statements/${x.id}/status`, { status: 'set_aside' }).then(load)}>No, Set It Aside</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
            </>) },
          ]} />}
        </>)}
        {sel.kind === 'kind' && (
          <>
            <h1>{kl(sel.key)?.plural ?? sel.key}</h1>
            {KIND_NOTE[sel.key] && <p className="kind-note">{KIND_NOTE[sel.key]}{sel.key === 'scene_plan' && <> <button className="btn link small" onClick={() => ctx.go('zoom')}>Open Narrative Zoom</button></>}</p>}
            {sel.key === 'beat' && (() => {
              const all = els.filter((e) => e.kind === 'beat');
              const subs = all.filter((e) => all.some((p) => p.id === e.parent_id));
              return subs.length > 0 ? <p className="kind-note">{all.length - subs.length} beats, plus {subs.length} smaller step{subs.length === 1 ? '' : 's'} inside them (the steps of {[...new Set(subs.map((x) => els.find((p) => p.id === x.parent_id)?.title))].join(' and ')}). The count beside Beats includes both; the Board shows the {all.length - subs.length} beats.</p> : null;
            })()}
            {!(pub && sel.key === 'character') && <KindTeach kind={sel.key} label={kl(sel.key)?.plural ?? sel.key} helpAnchor={slug(`${kl(sel.key)?.plural ?? sel.key}: every field`)} />}
            {sel.key === 'character' && els.filter((e) => e.kind === 'character').length > 1 && <AskThemAll ctx={ctx} people={els.filter((e) => e.kind === 'character')} />}
            {sel.key === 'scene_idea' ? <SceneIdeas ctx={ctx} onOpen={(id) => setSel({ kind: 'element', id })} /> : <KindList els={els.filter((e) => e.kind === sel.key)} all={els} summaries={summaries} onOpen={(id) => setSel({ kind: 'element', id })} />}
            {!(sel.key === 'storyworld' && count('storyworld') > 0) && sel.key !== 'scene_idea' && (
            <form className="row" onSubmit={addElement} style={{ marginTop: '1.5rem' }}>
              <input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="A name is enough to start" aria-label={`New ${kl(sel.key)?.label ?? 'item'}`} style={{ maxWidth: 360 }} />
              <button className="btn" type="submit">Add {kl(sel.key)?.label ?? 'Item'}</button>
            </form>)}
            {!(sel.key === 'storyworld' && count('storyworld') > 0) && sel.key !== 'scene_idea' && (
              <div className="bring-row">
                <button className="btn small" disabled={others.length === 0} aria-describedby={others.length === 0 ? 'bring-none' : undefined} onClick={() => setBringing(true)}>{V().kind === 'novel' ? 'Bring From Another Novel' : 'Bring From Another Project'}</button>
                {others.length === 0 && <span id="bring-none" className="small muted"> There is no other {V().kind === 'novel' ? 'novel' : 'project'} on your shelf to bring from yet.</span>}
              </div>
            )}
            {brought && brought.kind === sel.key && (
              <div className="notice bring-done" role="status">
                Brought {brought.brought.length} {brought.brought.length === 1 ? brought.words.one : brought.words.many} from {brought.novel}.{' '}
                {brought.brought.map((b: any, i: number) => <span key={b.id}>{i > 0 ? ', ' : ''}<button className="btn link" onClick={() => setSel({ kind: 'element', id: b.id })}>{b.title}</button></span>)}
              </div>
            )}
            {bringing && <BringDialog ctx={ctx} kind={sel.key} kindName={kindLabel(sel.key)} novels={others} onClose={() => setBringing(false)}
              onDone={(r) => { setBringing(false); setBrought({ ...r, kind: sel.key }); void load(); }} />}
            {sel.key === 'beat' && <p className="small muted">A beat you add here joins the Board after the last beat. To change the beat sheet itself, use My methods. <button className="btn link small" onClick={() => ctx.go('methods')}>Open My Methods</button></p>}
          </>
        )}
        {sel.kind === 'element' && <ElementPage key={sel.id} ctx={ctx} elementId={sel.id} focusField={sel.field} onOpen={(id) => setSel({ kind: 'element', id })} onChanged={() => void load()} />}
      </div></div>
    </div>
  );
}

// A map of the choices ahead, not a to-do list: no due dates, no percentages (R-A-042).
/** "Anthony's arc" already says arc: the kind is not said twice. */
const kindInTitle = (title: string, kind: string) => !!kind && String(title).toLowerCase().endsWith(String(kind).toLowerCase());

/** Rows gathered by the kind of record they belong to, in the order kinds first appear. */
function byKind(rows: any[]): [string, any[]][] {
  const m = new Map<string, any[]>();
  for (const r of rows) { const k = (r.element_kind && KIND_LABELS[r.element_kind]?.plural) || (r.kind_label ? r.kind_label[0].toUpperCase() + r.kind_label.slice(1) : 'Other'); m.set(k, [...(m.get(k) ?? []), r]); }
  return [...m.entries()];
}

/** Ask Them All: one question put to several characters, the answers side by side, each in its own voice. */
function AskThemAll({ ctx, people }: { ctx: Ctx; people: any[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [ids, setIds] = useState<Set<string>>(() => new Set(people.map((p) => p.id)));
  const [grid, setGrid] = useState<any>(null);
  const [error, setError] = useState('');
  const [sets, setSets] = useState<any[]>([]);
  useEffect(() => { if (open && !sets.length) api.get('/api/interview-sets?kind=character').then(setSets).catch(() => {}); }, [open, sets.length]);
  async function ask() {
    setError('');
    try { setGrid(await api.post(`/api/projects/${ctx.projectId}/ask-all`, { question: q, ids: [...ids] })); } catch (e) { setError((e as Error).message); }
  }
  async function save(a: any, value: string) {
    if ((a.answer ?? '') === value.trim()) return;
    try { await api.post(`/api/elements/${a.interviewId}/statements`, { field: 'answer', value: value.trim() || '(no answer)', status: 'developing', supersedes: a.statementId }); setGrid(await api.post(`/api/projects/${ctx.projectId}/ask-all`, { question: grid.question, ids: [] })); } catch (e) { setError((e as Error).message); }
  }
  const toggle = (id: string) => setIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  if (!open) return <p className="ask-all-open"><button className="btn small" onClick={() => setOpen(true)}>Ask Them All</button> <span className="small muted">One question to several characters, with their answers side by side.</span></p>;
  return (
    <section className="section ask-all" aria-label="Ask Them All">
      <div className="row"><h2 className="grow">Ask Them All</h2><button className="btn link small" onClick={() => { setOpen(false); setGrid(null); }}>Close</button></div>
      <p className="small muted">Put one question to several characters and answer as each, in their own voice. Side by side, it shows whether they truly sound different. Each answer is kept on that character's Interview page, in pencil.</p>
      <label className="field"><span>The Question</span><input type="text" list="ask-all-qs" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you lie about most often?" /></label>
      <datalist id="ask-all-qs">{sets.flatMap((x: any) => x.questions).map((x: string) => <option key={x} value={x} />)}</datalist>
      <fieldset className="ask-all-who"><legend className="small">Who Answers</legend>
        {people.map((p) => <label key={p.id} className="check"><input type="checkbox" checked={ids.has(p.id)} onChange={() => toggle(p.id)} /> {p.title}</label>)}
      </fieldset>
      <button className="btn write small" disabled={!q.trim() || !ids.size} onClick={() => void ask()}>Ask Them</button>
      {error && <div className="notice error" role="alert">{error}</div>}
      {grid && (
        <div className="ask-all-grid" aria-label="Their Answers">
          <p className="ask-all-q">{grid.question}</p>
          {grid.answers.map((a: any) => (
            <label key={a.interviewId} className="field ask-all-answer"><span>{a.title}</span><textarea rows={4} defaultValue={a.answer} placeholder={`As ${a.title}…`} onBlur={(e) => void save(a, e.target.value)} /></label>
          ))}
        </div>
      )}
    </section>
  );
}

/** Archetypes: every character through three lenses, and questions for characters who meet. */
function ArchetypesView({ ctx, onOpen, onKept }: { ctx: Ctx; onOpen: (id: string) => void; onKept: () => void }) {
  const [r, setR] = useState<any>(null);
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/archetypes`).then(setR).catch((e) => setError(e.message)); }, [ctx.projectId]);
  async function keep(q: string) {
    try { await api.post(`/api/projects/${ctx.projectId}/elements`, { kind: 'question', title: q }); setKept((k) => new Set(k).add(q)); onKept(); } catch (e) { setError((e as Error).message); }
  }
  if (!r) return error ? <div className="notice error" role="alert">{error}</div> : <p className="muted">Gathering…</p>;
  const seen = r.cast.filter((c: any) => c.set), unseen = r.cast.filter((c: any) => !c.set);
  return (
    <>
      <h1>Archetypes</h1>
      <p className="muted">Three lenses on your characters, side by side, all optional: the job each does in the plot, who each is at heart, and the fear and desire under everything they do. Set them on each character's record, under <strong>Archetypes and Personality</strong>; this page turns them into questions.</p>
      <dl className="lens-key small">
        <div><dt>Story Roles</dt><dd>The jobs in the plot, from the Hero's Journey: Hero, Mentor, Threshold Guardian, Herald, Shapeshifter, Shadow, Ally, Trickster. A role is a mask; one character can wear several.</dd></div>
        <div><dt>Archetype</dt><dd>Who they are at heart: one of twelve, each with a want, a fear, a gift and a shadow.</dd></div>
        <div><dt>Enneagram Type</dt><dd>Nine types built on fear and desire. Under pressure a type slides toward another; growing, it reaches toward a third.</dd></div>
      </dl>
      {error && <div className="notice error" role="alert">{error}</div>}
      {r.cast.length === 0 ? <p className="muted">No characters yet. Add one in Characters, and set their lenses on their record.</p> : (<>
        <section className="section" aria-label="Your Cast">
          <h2>Your Cast</h2>
          {seen.length === 0 && <p className="small muted">No character has a lens set yet. Open a character and fill in <strong>Story Roles</strong>, <strong>Archetype</strong> or <strong>Enneagram Type</strong>; each offers its choices to tap.</p>}
          <ul className="list lens-cast">
            {seen.map((c: any) => (
              <li key={c.id}>
                <button className="btn link lens-name" onClick={() => onOpen(c.id)}>{c.title}</button>
                <div className="lens-row small">
                  {c.roles.length > 0 && <span><span className="faint">Story Roles:</span> {c.roles.join(', ')}</span>}
                  {c.archetype && <span><span className="faint">Archetype:</span> {c.archetype.name}, wanting {c.archetype.wants} and fearing {c.archetype.fears}</span>}
                  {c.enneagram && <span><span className="faint">Enneagram:</span> Type {c.enneagram.n}, {c.enneagram.name}</span>}
                </div>
                {c.arc && <p className="small lens-arc">{c.arc}</p>}
              </li>
            ))}
          </ul>
          {unseen.length > 0 && seen.length > 0 && <p className="small muted">Not yet seen through any lens: {unseen.map((c: any, i: number) => <span key={c.id}>{i ? ', ' : ''}<button className="btn link small" onClick={() => onOpen(c.id)}>{c.title}</button></span>)}.</p>}
          {seen.length > 0 && r.missingRoles.length > 0 && <p className="small">No one is doing these jobs yet: {r.missingRoles.join(', ')}. That can be a choice; it is worth knowing.</p>}
        </section>
        {r.pairs.length > 0 && (
          <section className="section" aria-label="When They Meet">
            <h2>When They Meet</h2>
            <p className="small muted">Questions for two characters at a time, from what each wants and fears. Characters already connected come first. Keep a question and it joins your Questions and Ideas.</p>
            {r.pairs.map((p: any) => (
              <div key={p.a + p.b} className="lens-pair">
                <h3>{p.aTitle} and {p.bTitle}</h3>
                <ul className="list">{p.questions.map((q: string) => <li key={q}>{q} {kept.has(q) ? <span className="faint small">Kept.</span> : <button className="btn link small" onClick={() => void keep(q)}>Keep This Question</button>}</li>)}</ul>
              </div>
            ))}
          </section>
        )}
      </>)}
    </>
  );
}

/** Series Memory: the books in a series, and what the books before this one know. */
function SeriesView({ ctx, onBrought }: { ctx: Ctx; onOpen: (id: string) => void; onBrought: () => void }) {
  const [m, setM] = useState<any>(null);
  const [name, setName] = useState('');
  const [num, setNum] = useState('');
  const [picked, setPicked] = useState<Record<string, Set<string>>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const take = (x: any) => { setM(x); setName(x.series?.name ?? ''); setNum(x.series?.number ? String(x.series.number) : ''); };
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/series`).then(take).catch((e) => setError(e.message)); }, [ctx.projectId]);
  async function save() {
    setError(''); setMsg('');
    try { take(await api.put(`/api/projects/${ctx.projectId}/series`, { name, number: num ? Number(num) : null })); setMsg(name.trim() ? 'Saved.' : 'This book is no longer in a series.'); } catch (e) { setError((e as Error).message); }
  }
  const [records, setRecords] = useState<{ id: string; title: string; kind: string }[]>([]);
  const [plantId, setPlantId] = useState(''); const [plantFor, setPlantFor] = useState(''); const [plantNote, setPlantNote] = useState('');
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/elements`).then((l: any[]) => setRecords(l.filter((e) => ['clue', 'secret', 'object', 'question', 'idea', 'character', 'location', 'storyline', 'event', 'scene_plan'].includes(e.kind)).map((e) => ({ id: e.id, title: e.title, kind: e.kind })))).catch(() => {}); }, [ctx.projectId]);
  const run = async (f: () => Promise<any>, said = '') => { setError(''); setMsg(''); try { take(await f()); if (said) setMsg(said); } catch (e) { setError((e as Error).message); } };
  const plant = () => run(() => api.put(`/api/elements/${plantId}/planted`, { plan: { forBook: plantFor, note: plantNote } }), 'Planted for a later book.').then(() => { setPlantId(''); setPlantFor(''); setPlantNote(''); });
  const toggle = (book: string, id: string) => setPicked((p) => { const n = new Set(p[book] ?? []); if (n.has(id)) n.delete(id); else n.add(id); return { ...p, [book]: n }; });
  async function bring(book: any) {
    const ids = [...(picked[book.id] ?? [])]; if (!ids.length) return;
    setError(''); setMsg('');
    try { const r = await api.post(`/api/projects/${ctx.projectId}/bring`, { from: book.id, ids }); setMsg(`Brought ${ids.length === 1 ? 'one record' : `${ids.length} records`} from ${book.title}, each with what was decided and what is still in pencil.`); setPicked((p) => ({ ...p, [book.id]: new Set() })); take(await api.get(`/api/projects/${ctx.projectId}/series`)); onBrought(); void r; }
    catch (e) { setError((e as Error).message); }
  }
  if (!m) return error ? <div className="notice error" role="alert">{error}</div> : <p className="muted">Gathering…</p>;
  return (
    <>
      <h1>Series Memory</h1>
      <p className="muted">The books of a series, and what the books before this one know, so this book starts knowing the last: its people and places, and the threads it left open.</p>
      <section className="section series-form" aria-label="This Book's Series">
        <h2>This Book's Series</h2>
        <div className="row series-fields">
          <label className="field"><span>Series Name</span><input type="text" list="series-names" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: The Gull Point Mysteries" /></label>
          <datalist id="series-names">{m.names.map((n: string) => <option key={n} value={n} />)}</datalist>
          <label className="field series-num"><span>Book Number</span><input type="number" min={1} max={99} value={num} onChange={(e) => setNum(e.target.value)} /></label>
          <button className="btn" onClick={() => void save()}>Save the Series</button>
        </div>
        <p className="small muted">Give every book in the series the same series name, and each its number. Leave the name empty to take this book out of a series.</p>
      </section>
      {msg && <div className="notice" role="status">{msg}</div>}
      {error && <div className="notice error" role="alert">{error}</div>}
      {m.series && (<>
        <section className="section" aria-label="The Books">
          <h2>{m.series.name}</h2>
          <ol className="series-books">{m.books.map((b: any) => <li key={b.id}>{b.number ? `Book ${b.number}: ` : ''}<em>{b.title}</em>{b.isThis && <span className="faint small"> (this book)</span>}</li>)}</ol>
          {m.books.length === 1 && <p className="small muted">This is the only book in the series on your shelf so far. When another book has the same series name, what it knows appears here.</p>}
        </section>
        <section className="section series-plant" aria-label="Planted in This Book for Later">
          <h2>Planted in This Book for Later</h2>
          <p className="small muted">A clue, a secret, an object or a question you are setting down now to pay off in a later book. The later book sees it under the book it came from, and marks it paid off when it does.</p>
          {m.plantedHere.length > 0 && <ul className="list series-plants">{m.plantedHere.map((p: any) => (
            <li key={p.id}><strong>{p.title}</strong>{p.forBook && <span className="faint small"> for {p.forBook}</span>}{p.note && <span className="small series-note">{p.note}</span>}
              {p.paidIn && <span className="small series-paid"> Paid off in <em>{p.paidIn}</em>.</span>}
              <button className="btn link small" onClick={() => void run(() => api.put(`/api/elements/${p.id}/planted`, { plan: null }))}>Take It Off</button></li>
          ))}</ul>}
          <div className="row series-fields">
            <label className="field"><span>The Record</span><select value={plantId} onChange={(e) => setPlantId(e.target.value)}><option value="">Choose one</option>{records.filter((r) => !m.plantedHere.some((p: any) => p.id === r.id)).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
            <label className="field series-num"><span>For Which Book (Optional)</span><input type="text" value={plantFor} onChange={(e) => setPlantFor(e.target.value)} placeholder="Book 2" /></label>
          </div>
          <label className="field"><span>What It Sets Up</span><input type="text" value={plantNote} onChange={(e) => setPlantNote(e.target.value)} placeholder="The missing October 2012 page turns up" /></label>
          <button className="btn" disabled={!plantId} onClick={() => void plant()}>Plant It for a Later Book</button>
        </section>
        {m.before.map((x: any) => (
          <section key={x.book.id} className="section series-before" aria-label={`From ${x.book.title}`}>
            <h2>From {x.book.number ? `Book ${x.book.number}, ` : ''}<em>{x.book.title}</em></h2>
            {x.groups.length === 0 ? <p className="small muted">Nothing recorded in its Story Brain yet.</p> : x.groups.map((g: any) => (
              <div key={g.kind} className="choices-kind">
                <h3>{g.name} <span className="faint small">({g.records.length})</span></h3>
                <ul className="series-records">
                  {g.records.map((r: any) => (
                    <li key={r.id}><label className="check"><input type="checkbox" disabled={r.here} checked={r.here || !!picked[x.book.id]?.has(r.id)} onChange={() => toggle(x.book.id, r.id)} /> <span>{r.title} <span className="faint small">{r.here ? 'already in this book' : r.decided ? `${r.decided} decided` : 'nothing decided yet'}</span></span></label></li>
                  ))}
                </ul>
              </div>
            ))}
            {x.groups.length > 0 && <button className="btn write small" disabled={!(picked[x.book.id]?.size)} onClick={() => void bring(x.book)}>Bring the Ticked Ones Into This Book</button>}
            {x.planted.length > 0 && (<>
              <h3 className="series-threads-h">Planted for a Later Book</h3>
              <ul className="list series-plants">{x.planted.map((p: any) => (
                <li key={p.id}><strong>{p.title}</strong>{p.forBook && <span className="faint small"> for {p.forBook}</span>}{p.note && <span className="small series-note">{p.note}</span>}
                  {p.paidIn && <span className="small series-paid"> Paid off in <em>{p.paidIn}</em>.</span>}
                  {!p.paidIn && <button className="btn link small" aria-pressed={p.paidHere} onClick={() => void run(() => api.put(`/api/projects/${ctx.projectId}/paid-off`, { elementId: p.id, paid: !p.paidHere }))}>{p.paidHere ? 'Paid Off Here (Undo)' : 'It Pays Off in This Book'}</button>}
                </li>
              ))}</ul>
            </>)}
            <h3 className="series-threads-h">Threads It Left Open</h3>
            {x.threads.length === 0 ? <p className="small muted">Every promise it made was kept, and no question is left open.</p> : (
              <ul className="list series-threads">{x.threads.map((t: any, i: number) => <li key={i}>{t.text} <span className="faint small">{t.kind}</span></li>)}</ul>
            )}
          </section>
        ))}
      </>)}
    </>
  );
}

/**
 * One choice, opened: what depends on it in the story, and for each idea in pencil, the evidence behind it.
 * Evidence, never a verdict: which idea wins stays hers.
 */
function ChoiceDetail({ ctx, elementId, field, onOpen, ideas }: { ctx: Ctx; elementId: string; field: string; onOpen: (id: string) => void; ideas?: boolean }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { if (open && !d) api.get(`/api/projects/${ctx.projectId}/choice?element=${encodeURIComponent(elementId)}&field=${encodeURIComponent(field)}`).then(setD).catch((e) => setError(e.message)); }, [open, d, ctx.projectId, elementId, field]);
  const when = (iso: string) => { const t = new Date(iso); return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }); };
  const sceneName = (x: any) => `${x.chapter ? `Chapter ${x.chapter}, ` : ''}${x.title}`;
  const depends = d ? d.records.length + d.scenes.length + d.decided.length : 0;
  return (
    <>
      <button className="btn link small choice-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{ideas ? 'What Depends on It, and the Evidence' : 'What Depends on It'}</button>
      {open && (
        <div className="choice-detail">
          {error && <p className="small notice error" role="alert">{error}</p>}
          {!d && !error && <p className="small muted">Looking through your story…</p>}
          {d && (<>
            <h4>What Depends on It</h4>
            {depends === 0 ? <p className="small muted">Nothing in your story leans on this yet, so it is free to go any way you like.</p> : (
              <ul className="choice-list">
                {d.decided.length > 0 && <li>On {d.element.title}'s own record, you have already decided: {d.decided.join(', ')}.</li>}
                {d.records.map((r: any, i: number) => <li key={r.id + i}><button className="btn link small" onClick={() => onOpen(r.id)}>{r.title}</button> <span className="faint">({r.kind})</span>: {r.says}.</li>)}
                {d.scenes.length > 0 && <li>{d.scenes.length === 1 ? 'One scene' : `${d.scenes.length} scenes`} on your pages: {d.scenes.slice(0, 8).map((x: any, i: number) => <span key={x.id}>{i ? ', ' : ''}<button className="btn link small" onClick={() => ctx.openScene(x.id)}>{sceneName(x)}</button> <span className="faint">({x.why})</span></span>)}{d.scenes.length > 8 ? `, and ${d.scenes.length - 8} more` : ''}.</li>}
              </ul>
            )}
            {ideas && (<>
              <h4>The Evidence for Each Idea</h4>
              {d.options.length === 0 ? <p className="small muted">No ideas in pencil here yet.</p> : (
                <ol className="choice-options">
                  {d.options.map((o: any) => (
                    <li key={o.id}>
                      <p className="choice-idea">{o.value || <span className="muted">(an idea with no words yet)</span>}</p>
                      <p className="small muted">{o.status === 'proposed' ? 'A suggestion' : 'In pencil'}, from {o.who === 'You' ? 'you' : o.who}{o.when ? `, ${when(o.when)}` : ''}{o.source ? `, in ${o.source.name}` : ''}.</p>
                      {o.excerpt && <blockquote className="choice-excerpt small">{o.excerpt}</blockquote>}
                      {o.note && <p className="small">Your note: {o.note}</p>}
                      <p className="small">{o.pages.length === 0 ? <span className="muted">Nothing on your pages leans toward it yet.</span> : <>Your pages already lean toward it in {o.pages.map((x: any, i: number) => <span key={x.id}>{i ? ', ' : ''}<button className="btn link small" onClick={() => ctx.openScene(x.id)}>{sceneName(x)}</button> <span className="faint">({x.words.join(', ')})</span></span>)}.</>}</p>
                    </li>
                  ))}
                </ol>
              )}
              <p className="small muted">Which idea becomes the decision is yours. <button className="btn link small" onClick={() => onOpen(d.element.id)}>Open {d.element.title}</button> to ink one.</p>
            </>)}
          </>)}
        </div>
      )}
    </>
  );
}

function ChoicesAhead({ ctx, onOpen, onNotes }: { ctx: Ctx; onOpen: (id: string) => void; onNotes: () => void }) {
  const [m, setM] = useState<any>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/open-decisions`).then(setM).catch(() => {}); }, [ctx.projectId]);
  if (!m) return <p className="muted">Gathering…</p>;
  return (
    <>
      <h1>Choices Ahead</h1>
      <p className="muted">Not a list to finish before you write. Many of these will answer themselves as you draft.</p>
      <Pages storeKey={`choices:${ctx.projectId}`} label="Choices Ahead" pages={[
        { title: `${statusWord(ctx.settings, 'unanswered')} (${m.stillOpen.length})`, filled: m.stillOpen.length > 0, content: (
          <section><p className="small muted">Places you marked as not decided yet, gathered by kind of record.</p>{m.stillOpen.length === 0 ? <p className="muted small">Nothing marked.</p> : byKind(m.stillOpen).map(([k, rows]) => (
            <div key={k} className="choices-kind"><h3>{k} <span className="faint small">({rows.length})</span></h3><ul className="list">{rows.map((s: any) => <li key={s.id} className="st" data-s="unanswered"><button className="btn link" onClick={() => onOpen(s.element_id)}>{s.element_title}</button>, {s.field_label}{valueText(s.value) ? <>: <RefText text={valueText(s.value)} projectId={ctx.projectId} /></> : ''} <ChoiceDetail ctx={ctx} elementId={s.element_id} field={s.field} onOpen={onOpen} /></li>)}</ul></div>))}</section>) },
        { title: `Possibilities (${m.choosing.length})`, filled: m.choosing.length > 0, content: (
          <section><p className="small muted">Places with ideas in pencil and no decision yet, gathered by kind of record.</p>{m.choosing.length === 0 ? <p className="muted small">None.</p> : byKind(m.choosing).map(([k, rows]) => (
            <div key={k} className="choices-kind"><h3>{k} <span className="faint small">({rows.length})</span></h3><ul className="list">{rows.map((c: any) => <li key={c.element_id + c.field} className="st" data-s="developing"><button className="btn link" onClick={() => onOpen(c.element_id)}>{c.element_title}</button>, {c.field_label} <span className="faint small">({c.options === 1 ? 'one idea so far' : `${c.options} ideas side by side`})</span> <ChoiceDetail ctx={ctx} elementId={c.element_id} field={c.field} onOpen={onOpen} ideas /></li>)}</ul></div>))}</section>) },
        { title: `Questions I Have (${m.questions.length})`, filled: m.questions.length > 0, content: (
          <section><p className="small muted">Your open questions, the same ones kept in Questions and ideas. <button className="btn link small" onClick={onNotes}>Open Questions and Ideas</button></p>{m.questions.length === 0 ? <p className="muted small">None open.</p> : <ul className="list">{m.questions.map((q: any) => <li key={q.id} className="st" data-s="unanswered"><button className="btn link" style={{ textAlign: 'left' }} onClick={() => onOpen(q.id)}><RefText text={q.title} inert /></button></li>)}</ul>}</section>) },
        { title: `${MOSAIC ? "I've Got It" : 'Kept for You'} (${m.reserved.length})`, filled: m.reserved.length > 0, content: (
          <section>{m.reserved.length === 0 ? <p className="muted small">{MOSAIC ? 'Nothing tagged.' : 'Nothing marked.'}</p> : <ul className="list">{m.reserved.map((r: any) => <li key={r.id}>{r.what === 'element' ? <button className="btn link" onClick={() => onOpen(r.id)}>{r.title}</button> : <span>{r.title} (scene)</span>} <span className="hers">{tagWord(r.reserved)}</span></li>)}</ul>}</section>) },
        { title: `Suggestions Waiting (${m.pending.length + (m.slips ?? 0)})`, filled: m.pending.length + (m.slips ?? 0) > 0, content: (
          <section><p className="small">{m.pending.length + (m.slips ?? 0) === 0 ? 'None.' : `${m.pending.length + (m.slips ?? 0)} waiting for you, in Suggestions waiting in the list on the left.`}</p></section>) },
      ]} />
    </>
  );
}

/** A kind's records. Records inside another of the same kind (a Finale's steps) sit under it; records that belong
 *  to another kind of record (a character's hidden moves) say whose they are. */
function KindList({ els, all, summaries, onOpen }: { els: any[]; all: any[]; summaries: Record<string, any>; onOpen: (id: string) => void }) {
  const ids = new Set(els.map((e) => e.id));
  const top = els.filter((e) => !e.parent_id || !ids.has(e.parent_id));
  const kids = (id: string) => els.filter((e) => e.parent_id === id);
  if (!els.length) return <p className="muted small">None yet.</p>;
  const row = (e: any, inner = false): React.ReactNode => {
    const sm = summaries[e.id];
    const owner = e.parent_id && !ids.has(e.parent_id) ? all.find((p) => p.id === e.parent_id) : null;
    const counts = sm ? [sm.established && `${sm.established} decided`, sm.developing && `${sm.developing} developing`, sm.unanswered && `${sm.unanswered} still open`].filter(Boolean).join(', ') : '';
    return (
      <li key={e.id} className={'kind-row' + (inner ? ' inner' : '')}>
        <div className="row">
          <button className="btn link grow" style={{ textAlign: 'left', fontSize: inner ? '1rem' : '1.05rem' }} onClick={() => onOpen(e.id)}><RefText text={e.title} inert /></button>
          {e.reserved && <span className="hers">{tagWord(e.reserved)}</span>}
          {counts && <span className="kind-counts">{counts}</span>}
        </div>
        {(owner || sm?.bits?.length > 0) && (
          <div className="kind-summary">{owner && <span>{owner.title}. </span>}{(sm?.bits ?? []).map((b: any, i: number) => <span key={i}><span className="faint">{b.label}:</span> {b.value} </span>)}</div>
        )}
        {kids(e.id).length > 0 && <ul className="list kind-inner">{kids(e.id).map((k) => row(k, true))}</ul>}
      </li>
    );
  };
  return <ul className="list kind-list">{top.map((e) => row(e))}</ul>;
}

/**
 * Bring records from another novel on her shelf. She picks the novel, ticks the records she wants, and they come
 * over as copies, each saying where it came from. Nothing is merged and nothing in the other novel changes.
 */
function BringDialog({ ctx, kind, kindName, novels, onClose, onDone }: { ctx: Ctx; kind: string; kindName: any; novels: any[]; onClose: () => void; onDone: (r: any) => void }) {
  const [from, setFrom] = useState<string>(novels.length === 1 ? novels[0].id : '');
  const [data, setData] = useState<any>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null); setPicked(new Set()); setError('');
    if (!from) return;
    api.get(`/api/projects/${ctx.projectId}/bring?from=${encodeURIComponent(from)}&kind=${encodeURIComponent(kind)}`).then(setData).catch((e) => setError((e as Error).message));
  }, [from, kind, ctx.projectId]);
  const one = (kindName?.label ?? 'record').toLowerCase(), many = (kindName?.plural ?? 'records').toLowerCase();
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  async function bring() {
    if (!picked.size) return;
    setBusy(true); setError('');
    try { onDone(await api.post(`/api/projects/${ctx.projectId}/bring`, { from, ids: [...picked] })); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="bring-h" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dialog">
        <h2 id="bring-h">Bring {many} from another novel</h2>
        <p className="small muted">Choose the ones you want. Each comes over as its own copy, with what you decided and what is still in pencil. Changing the copy never changes the original.</p>
        <label className="field"><span>From Which Novel?</span>
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">Choose a Novel</option>
            {novels.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </label>
        {error && <div className="notice error" role="alert">{error}</div>}
        {from && !data && !error && <p className="muted small">Looking…</p>}
        {data && (data.records.length === 0 ? <p className="muted">{data.novel.title} has no {many} yet.</p> : (
          <>
            <ul className="list bring-list" aria-label={`${kindName?.plural ?? 'Records'} in ${data.novel.title}`}>
              {data.records.map((r: any) => (
                <li key={r.id} className="bring-item">
                  <label className="row" style={{ alignItems: 'flex-start', gap: '0.5rem' }}>
                    <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                    <span className="grow">
                      <strong>{r.title}</strong>
                      <span className="small muted" style={{ display: 'block' }}>{r.line}</span>
                      {r.alreadyHere && <span className="small bring-warn" style={{ display: 'block' }}>Already here: {r.title}. If you bring it, you will have two, and you can choose later what to keep.</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="small muted">Connections stay behind, because the records they point to are in the other novel.</p>
          </>
        ))}
        <div className="row" style={{ marginTop: '1rem' }}>
          <button className="btn" disabled={!picked.size || busy} onClick={() => void bring()}>{picked.size ? `Bring ${picked.size} ${picked.size === 1 ? one : many}` : `Bring ${many}`}</button>
          <button className="btn link" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
