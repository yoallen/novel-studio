import { BRAND } from '../brand';
import { Fragment, useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { V } from './vocab';
import { SHAPES, THINK_FIELDS, DRIVE_FIELDS, kindWriting } from './pressTeach';

// Remind me: the story's memory and the craft, beside the page. It only reads; nothing she writes is touched,
// and she never has to leave the scene. Each answer links to where its full page lives, for when she wants more.

export type Topic = 'characters' | 'voice' | 'storylines' | 'knows' | 'decided' | 'promises' | 'next' | 'beat' | 'beats' | 'scene' | 'names' | 'when'
  | 'due' | 'covered' | 'unchecked' | 'piece' | 'chapter' | 'arguing';

/** The reminders that fit each kind of project. A publication asks about issues, coverage and checking;
 *  a nonfiction book about the reader's promise; a novel about its story. */
const FOR_KIND: Record<string, Topic[]> = {
  novel: ['characters', 'names', 'when', 'voice', 'storylines', 'knows', 'decided', 'promises', 'next', 'beat', 'beats', 'scene'],
  nonfiction: ['chapter', 'characters', 'names', 'when', 'voice', 'decided', 'next'],
  publication: ['arguing', 'due', 'covered', 'unchecked', 'piece', 'names', 'decided'],
};
/** Each room's reminders, by kind: the ones a novel's room asks, and the ones that take their place elsewhere. */
export const roomTopics = (novel: Topic[], nonfiction: Topic[], publication: Topic[]): Topic[] =>
  V().kind === 'publication' ? publication : V().kind === 'nonfiction' ? nonfiction : novel;

const QUESTIONS: Record<Topic, string> = {
  characters: 'Who Are My Characters?',
  voice: 'Whose Voice Is This?',
  storylines: 'Where Did I Leave a Storyline?',
  knows: 'What Does My Viewpoint Character Know Right Now?',
  decided: 'What Did I Decide About…',
  promises: 'What Did I Promise the Reader?',
  next: 'What Comes Next in My Plan?',
  beat: 'What Does This Beat Need?',
  beats: 'Remind Me About a Beat…',
  scene: 'What Makes a Scene Work?',
  names: 'Who Goes by What Name?',
  when: 'When Is This?',
  arguing: 'What Is This Piece For?',
  due: 'What Is Due Next?',
  covered: 'Have I Covered This Before?',
  unchecked: 'What Still Needs Checking?',
  piece: 'What Makes a Piece Work?',
  chapter: 'What Does This Chapter Promise?',
};

/** Where each answer comes from, for a writer still learning the program. She can hide these lines. */
const SOURCE: Partial<Record<Topic, string>> = {
  characters: 'From your character records in the Story Brain.',
  voice: "From the viewpoint set on this scene, its chapter, or the book's Story World.",
  storylines: 'From your storyline records, and the scene cards that move each one forward (Narrative Zoom, Continuity Checks, Storylines).',
  knows: 'From Who Knows What, in Narrative Zoom.',
  decided: 'From everything you marked Decided, anywhere in the Story Brain.',
  promises: 'From Setups and Payoffs, in Narrative Zoom.',
  next: 'From the scene cards on your plan, in Narrative Zoom.',
  beat: "From your beat sheet's teaching for this beat.",
  names: 'From Also Called, on each character\'s record in the Story Brain.',
  when: "From When It Happens on this scene's card, Year Born on each character, and the Story World's Time page.",
  due: 'From the Editorial Calendar: each issue, and each piece\'s Article Card.',
  covered: 'From the Article Cards of every other issue: headline, angle and tags.',
  unchecked: "From this piece's Article Card: its facts, quotes and links not yet checked, and any source off the record.",
  piece: "From this piece's Article Card.",
  arguing: "From What Kind of Piece, Thinking It Through and The Outline, on this piece's Article Card.",
  chapter: "From this chapter's Chapter Card.",
};
const SHOW_SOURCE = 'ns-remind-source';

export function RemindMe({ ctx, sceneId, onShowPlan, topics, startAt, title = 'Remind Me' }: { ctx: Ctx; sceneId: string; onShowPlan: () => void; topics?: Topic[]; startAt?: Topic | null; title?: string }) {
  const [menu, setMenu] = useState<any>(null);
  const [topic, setTopic] = useState<Topic | null>(startAt ?? null);
  const [showSource, setShowSource] = useState(() => { try { return localStorage.getItem(SHOW_SOURCE) !== 'off'; } catch { return true; } });
  const fits = FOR_KIND[V().kind] ?? FOR_KIND.novel!;
  const has = (t: Topic) => fits.includes(t) && (!topics || topics.includes(t));
  const [beatId, setBeatId] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => { api.get(`/api/scenes/${sceneId}/remind/menu`).then(setMenu).catch((e) => setError(e.message)); }, [sceneId]);
  useEffect(() => {
    setData(null); setError('');
    if (!topic || topic === 'decided') return;
    const url = topic === 'beat' && beatId ? `/api/scenes/${sceneId}/remind/beat?beat=${beatId}`
      : topic === 'due' ? `/api/projects/${ctx.projectId}/issue-desk`
      : topic === 'covered' ? `/api/projects/${ctx.projectId}/covered?sceneId=${sceneId}`
      : topic === 'unchecked' ? `/api/scenes/${sceneId}/fact-check`
      : topic === 'piece' || topic === 'arguing' ? `/api/scenes/${sceneId}/piece`
      : topic === 'chapter' ? null
      : `/api/scenes/${sceneId}/remind/${topic}`;
    if (url) { api.get(url).then(setData).catch((e) => setError(e.message)); return; }
    // The chapter this section sits in, then its card.
    api.get(`/api/scenes/${sceneId}`).then((sc: any) => Promise.all([api.get(`/api/chapters/${sc.chapter_id}/card`), api.get(`/api/projects/${ctx.projectId}/outline`)])
      .then(([card, o]: any[]) => setData({ card, chapter: o.chapters.find((c: any) => c.id === sc.chapter_id)?.title ?? '' }))).catch((e) => setError(e.message));
  }, [topic, beatId, sceneId]);
  // What did I decide about: looks as she types, after a short pause.
  useEffect(() => {
    if (topic !== 'decided') return;
    const t = window.setTimeout(() => {
      if (q.trim().length < 2) { setData(null); return; }
      api.get(`/api/scenes/${sceneId}/remind/decided?q=${encodeURIComponent(q.trim())}`).then(setData).catch((e) => setError(e.message));
    }, 300);
    return () => window.clearTimeout(t);
  }, [q, topic, sceneId]);

  const open = (t: Topic, beat?: string) => { setBeatId(beat ?? null); setTopic(t); };
  const back = () => { setTopic(null); setBeatId(null); setQ(''); };
  const openRecord = (id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
  const pov = menu?.povName as string | null | undefined;

  const ask = (t: Topic, title: string, hint?: string | null, beat?: string) => !has(t) ? null : (
    <li><button className="remind-q" onClick={() => open(t, beat)}>{title}</button>{hint && <span className="remind-hint">{hint}</span>}</li>
  );

  return (
    <div className="remind">
      <h2 className="remind-head">{title}</h2>
      <p className="small muted remind-sub">{V().kind === 'novel' ? 'Your story and your craft, without leaving the page.' : `Your ${V().project} and your craft, without leaving the page.`}</p>
      {error && <div className="notice error small">{error}</div>}
      {!topic ? (
        <>
          <p className="remind-group">{V().kind === 'novel' ? 'Your Story' : `Your ${V().Project}`}</p>
          <ul className="remind-list">
            {ask('arguing', QUESTIONS.arguing, 'Its heart, what the reader takes away, and your outline, while you write.')}
            {ask('due', QUESTIONS.due, 'The next issue, its lineup, and anything running late.')}
            {ask('covered', QUESTIONS.covered, 'Pieces in other issues that share this one\'s words, so you do not repeat yourself.')}
            {ask('unchecked', QUESTIONS.unchecked, 'Facts, quotes and links on this piece not yet checked.')}
            {ask('chapter', QUESTIONS.chapter, 'What this chapter promised the reader, and what they should take away.')}
            {ask('characters', V().kind === 'novel' ? 'Remind Me, Who Are My Characters?' : 'Who Is in This Book?')}
            {ask('names', QUESTIONS.names, 'Nicknames, family names, and who calls whom what.')}
            {ask('when', QUESTIONS.when, "This scene's day and year, and everyone's age in it.")}
            {ask('voice', 'Whose Voice Is This?', menu?.voice ?? 'No viewpoint set for this scene yet.')}
            {ask('storylines', 'Where Did I Leave a Storyline?')}
            {ask('knows', pov ? `What Does ${pov.split(' ')[0]} Know Right Now?` : QUESTIONS.knows, pov ? `${pov} is this scene's viewpoint character.` : null)}
            {ask('decided', QUESTIONS.decided)}
            {ask('promises', QUESTIONS.promises, 'Setups still waiting for their payoff.')}
            {ask('next', QUESTIONS.next)}
          </ul>
          {(has('beat') || has('beats') || has('scene') || has('piece')) && <p className="remind-group">Your Craft</p>}
          <ul className="remind-list">
            {ask('piece', QUESTIONS.piece, 'The headline, angle, lede, nut graf and kicker, with what you wrote for this piece.')}
            {menu?.beat && ask('beat', `What Does This Beat Need? ${menu.beat.name}`, `This scene is placed on the ${menu.beat.name}${menu.beat.decided ? '' : ', for now'}.`, menu.beat.id)}
            {menu?.hasBeats && ask('beats', QUESTIONS.beats)}
            {ask('scene', QUESTIONS.scene)}
          </ul>
          {!topics && <p className="small faint remind-keys">Ctrl+Shift+M opens and closes Remind Me from the page.</p>}
          <button className="btn link small remind-source-toggle" onClick={() => { const v = !showSource; setShowSource(v); try { localStorage.setItem(SHOW_SOURCE, v ? 'on' : 'off'); } catch { /* fine */ } }}>{showSource ? 'Hide Where Answers Come From' : 'Show Where Answers Come From'}</button>
        </>
      ) : (
        <div className="remind-answer">
          <button className="btn link small remind-back" onClick={back}>All Reminders</button>
          {topic === 'characters' && <Characters data={data} openRecord={openRecord} />}
          {topic === 'voice' && <Voice data={data} openRecord={openRecord} onShowPlan={onShowPlan} />}
          {topic === 'storylines' && <Storylines data={data} />}
          {topic === 'knows' && <Knows data={data} />}
          {topic === 'decided' && <Decided q={q} setQ={setQ} data={data} openRecord={openRecord} />}
          {topic === 'promises' && <Promises data={data} />}
          {topic === 'next' && <Next data={data} />}
          {topic === 'beat' && <Beat data={data} showBeat={ctx.showBeat} />}
          {topic === 'beats' && <BeatList data={data} pick={(id) => open('beat', id)} />}
          {topic === 'scene' && <SceneWork data={data} onShowPlan={onShowPlan} />}
          {topic === 'names' && <Names data={data} openRecord={openRecord} />}
          {topic === 'when' && <When data={data} openRecord={openRecord} />}
          {topic === 'due' && <Due data={data} open={(id) => { ctx.openScene(id); }} />}
          {topic === 'covered' && <Covered data={data} />}
          {topic === 'unchecked' && <Unchecked data={data} />}
          {topic === 'piece' && <PieceWork data={data} />}
          {topic === 'arguing' && <Arguing data={data} />}
          {topic === 'chapter' && <ChapterPromise data={data} />}
          {showSource && SOURCE[topic] && <p className="small faint remind-source">{SOURCE[topic]}</p>}
        </div>
      )}
    </div>
  );
}

const Loading = () => <p className="small faint">Looking…</p>;
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

function Due({ data, open }: { data: any; open: (id: string) => void }) {
  if (!data) return <><H>What Is Due Next?</H><Loading /></>;
  const nx = data.next;
  return (<>
    <H>What Is Due Next?</H>
    {data.late.length > 0 && (<>
      <Label>Running Late</Label>
      <ul className="remind-people">{data.late.map((p: any) => <li key={p.id}><div className="remind-name"><b>{p.title}</b><span className="small muted">{p.issue}</span></div><div className="small remind-waiting">Was due {day(p.deadline)}. {p.statusName}.</div><button className="btn link small" onClick={() => open(p.id)}>Open This Piece</button></li>)}</ul>
    </>)}
    {!nx ? <p className="small muted">No issue is open. Plan the next one on the Editorial Calendar.</p> : (<>
      <Label>{nx.title}{nx.date ? `, ${day(nx.date)}` : ', no date yet'}</Label>
      <p className="remind-line">{nx.statusName}. {nx.words.toLocaleString()}{data.issueWords ? ` of a usual ${data.issueWords.toLocaleString()}` : ''} words so far{nx.toCheck ? `, ${nx.toCheck} thing${nx.toCheck === 1 ? '' : 's'} still to check` : ''}.</p>
      {nx.pieces.length === 0 ? <p className="small muted">Its lineup is empty.</p> : (
        <ul className="remind-people">{nx.pieces.map((p: any) => (
          <li key={p.id}><div className="remind-name"><b>{p.title}</b>{p.department && <span className="small muted">{p.department}</span>}</div>
            <div className="small muted">{p.statusName}{p.deadline ? `, due ${day(p.deadline)}` : ''}, {p.words.toLocaleString()}{p.assignedWords ? ` of ${p.assignedWords.toLocaleString()}` : ''} words</div></li>
        ))}</ul>
      )}
    </>)}
  </>);
}

function Covered({ data }: { data: any[] | null }) {
  return (<>
    <H>Have I Covered This Before?</H>
    {!data ? <Loading /> : data.length === 0 ? <p className="small muted">Nothing in your other issues yet. Every piece you file, with its headline, angle and tags, shows here.</p> : (
      <ul className="remind-people">{data.slice(0, 12).map((p) => (
        <li key={p.id}><div className="remind-name"><b>{p.headline}</b><span className="small muted">{p.issue}{p.date ? `, ${day(p.date)}` : ''}</span></div>
          {p.angle && <div className="remind-line">{p.angle}</div>}
          {p.shared.length > 0 && <div className="small remind-waiting">Shares: {p.shared.join(', ')}</div>}</li>
      ))}</ul>
    )}
    <p className="small faint">The closest to this piece come first. A shared word is a nudge to find a new angle, not a rule.</p>
  </>);
}

function Unchecked({ data }: { data: any }) {
  if (!data) return <><H>What Still Needs Checking?</H><Loading /></>;
  const label: Record<string, string> = { claim: 'Fact to Check', quote: 'Quote', link: 'Link', source: 'Off the Record' };
  return (<>
    <H>What Still Needs Checking?</H>
    {data.clear ? <p className="remind-line">Everything on this piece's Article Card is checked.</p> : (
      <ul className="remind-people">{data.items.map((x: any, i: number) => <li key={i}><div className="remind-name"><b>{label[x.kind] ?? x.kind}</b></div><div className="remind-line">{x.text}</div><div className="small muted">{x.why}</div></li>)}</ul>
    )}
    <p className="small faint">Mark each one checked on the Article Card once you have confirmed it.</p>
  </>);
}

const PIECE_TEACH: [string, string, string][] = [
  ['headline', 'Headline', 'Tells the reader what they get, in the fewest true words. A clever headline that hides the subject loses the reader who skims.'],
  ['dek', 'Dek', 'The line under the headline: the promise in a sentence. It answers "why should I read this now?"'],
  ['angle', 'Angle', 'The one way into the subject this piece takes. Without one, a piece tries to say everything and says little.'],
  ['lede', 'Lede', 'The opening. It earns the second paragraph. The common slip is warming up for three sentences before the point arrives.'],
  ['nutGraf', 'Nut Graf', 'The paragraph that says why this matters and what the piece is about. Readers who stay past it stay to the end.'],
  ['kicker', 'Kicker', 'The ending that lands: a line, an image or a quote the reader carries out with them.'],
];
function PieceWork({ data }: { data: any }) {
  return (<>
    <H>What Makes a Piece Work?</H>
    <p className="remind-line">A piece makes one promise and keeps it: a headline that names it, an angle that narrows it, a lede that pulls the reader in, and a kicker that sends them out. Under each is what this piece's Article Card holds.</p>
    {!data ? <Loading /> : (
      <ul className="remind-people">{PIECE_TEACH.map(([k, label, why]) => (
        <li key={k}><div className="remind-name"><b>{label}</b></div><div className="small muted">{why}</div>
          <div className="remind-line remind-yours">{data[k]?.trim() ? data[k] : <span className="faint">Not written on this piece's Article Card yet.</span>}</div></li>
      ))}</ul>
    )}
  </>);
}

function Arguing({ data }: { data: any }) {
  if (!data) return <><H>What Is This Piece For?</H><Loading /></>;
  const t = data.thinking ?? {};
  const kw = kindWriting(data.shape ?? '');
  const shape = SHAPES.find((x) => x.key === data.shape);
  const rows = ([['thesis', kw.heart], ...DRIVE_FIELDS[kw.drive].map((k) => [k, THINK_FIELDS[k]?.label ?? k]), ['takeaway', THINK_FIELDS.takeaway!.label]] as [string, string][]).filter(([k]) => (t[k] ?? '').trim());
  return (<>
    <H>What Is This Piece For?</H>
    <p className="remind-line">{shape ? shape.name : 'Still discovering what kind of piece this is'}{data.alsoKinds?.length ? `, with something of ${data.alsoKinds.map((k: string) => SHAPES.find((x) => x.key === k)?.name).filter(Boolean).join(' and ')}` : ''}.{data.reader ? ` For ${data.reader}` : ''}</p>
    {rows.length === 0 ? <p className="small muted">Nothing written yet. Thinking It Through, on this piece's Article Card, holds its heart and what the reader takes away.</p> : (
      <dl className="remind-facts">{rows.map(([k, l]) => <Fragment key={k}><dt>{l}</dt><dd>{t[k]}</dd></Fragment>)}</dl>
    )}
    {data.questions?.some((x: any) => x.q?.trim()) && (<><Label>My Questions</Label><ul className="remind-bullets">{data.questions.filter((x: any) => x.q?.trim()).map((x: any) => <li key={x.id}>{x.q}</li>)}</ul></>)}
    {(t.keep ?? '').trim() && (<><Label>Lines I Want to Keep</Label><ul className="remind-bullets">{String(t.keep).split('\n').filter((x: string) => x.trim()).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>)}
    {t.terms?.length > 0 && (<><Label>Terms I Am Defining</Label><ul className="remind-bullets">{t.terms.map((x: any) => <li key={x.id}><b>{x.word}</b>{x.means ? `: ${x.means}` : ''}</li>)}</ul></>)}
    {data.outline?.length > 0 && (<><Label>The Outline</Label><ol className="remind-bullets">{data.outline.map((o: any) => <li key={o.id}><b>{o.move}</b>{o.note ? `: ${o.note}` : ''}</li>)}</ol></>)}
  </>);
}

function ChapterPromise({ data }: { data: any }) {
  if (!data) return <><H>What Does This Chapter Promise?</H><Loading /></>;
  const k = data.card;
  return (<>
    <H>What Does This Chapter Promise?</H>
    <Label>{data.chapter}</Label>
    <dl className="remind-facts">
      <dt>The Promise</dt><dd>{k.promise || <span className="faint">Not written yet.</span>}</dd>
      <dt>The Takeaway</dt><dd>{k.takeaway || <span className="faint">Not written yet.</span>}</dd>
    </dl>
    {k.questions.length > 0 && (<><Label>Reflection Questions</Label><ul className="remind-bullets">{k.questions.map((q: string, i: number) => <li key={i}>{q}</li>)}</ul></>)}
    <p className="small faint">A section earns its place when it moves the reader toward the takeaway. Open the Chapter Card in the Writing Room to change these.</p>
  </>);
}
const H = ({ children }: { children: React.ReactNode }) => <h3 className="remind-title">{children}</h3>;
const Label = ({ children }: { children: React.ReactNode }) => <p className="remind-group">{children}</p>;

function Characters({ data, openRecord }: { data: any[] | null; openRecord: (id: string) => void }) {
  return (<>
    <H>Who Are My Characters?</H>
    {!data ? <Loading /> : data.length === 0 ? <p className="small muted">No characters yet. Add them in the Story Brain, under Characters, and they show here.</p> : (
      <ul className="remind-people">
        {data.map((c) => (
          <li key={c.id}>
            <div className="remind-name"><b>{c.title}</b>{(c.role || c.importance) && <span className="small muted">{c.role ?? c.importance}</span>}</div>
            {c.essence ? <div className="remind-line">{c.essence}</div> : <div className="small faint">Who they are is still blank.</div>}
            <button className="btn link small" onClick={() => openRecord(c.id)}>Open in the Story Brain</button>
          </li>
        ))}
      </ul>
    )}
    {data && data.length > 0 && <p className="small faint">The line under each name is their Who they are, on the first page of their record.</p>}
  </>);
}

function Voice({ data, openRecord, onShowPlan }: { data: any; openRecord: (id: string) => void; onShowPlan: () => void }) {
  if (!data) return <><H>Whose Voice Is This?</H><Loading /></>;
  const first = data.pov?.title?.split(' ')[0];
  return (<>
    <H>Whose Voice Is This?</H>
    <Label>This scene</Label>
    {!data.pov && !data.person && !data.tense ? (
      <p className="small muted">No viewpoint is set for this scene or its chapter yet, so there is nothing to remind you of. It only matters if you work that way. To set it, open the scene plan and turn to its page 2, About it.</p>
    ) : (
      <dl className="remind-facts">
        {data.pov && <><dt>Viewpoint</dt><dd><b>{data.pov.title}</b></dd></>}
        {data.narrator && <><dt>Narrator</dt><dd>{data.narrator.title}</dd></>}
        {data.person && <><dt>Person</dt><dd>{data.person}</dd></>}
        {data.tense && <><dt>Tense</dt><dd>{data.tense}</dd></>}
        {data.distance && <><dt>Distance</dt><dd>{data.distance}</dd></>}
      </dl>
    )}
    {data.from === 'chapter' && <p className="small faint">Set for {data.chapter}, so every scene in it follows unless a scene says otherwise.</p>}
    {data.sounds && (data.sounds.accent || data.sounds.habits.length > 0 || data.sounds.languages.length > 0) && (<>
      <Label>How {first} sounds</Label>
      {data.sounds.accent && <p className="remind-line">{data.sounds.accent}</p>}
      {data.sounds.habits.length > 0 && <ul className="remind-bullets">{data.sounds.habits.map((h: string, i: number) => <li key={i}>{h}</li>)}</ul>}
      {data.sounds.languages.length > 0 && <p className="small muted">Speaks: {data.sounds.languages.join(', ')}</p>}
    </>)}
    {data.pov && data.sounds && !data.sounds.accent && data.sounds.habits.length === 0 && <p className="small faint">{first}'s Language and voice is still blank in the Story Brain.</p>}
    <div className="remind-links">
      {data.pov && <button className="btn link small" onClick={() => openRecord(data.pov.id)}>Open {first}'s record in the Story Brain</button>}
      <button className="btn link small" onClick={onShowPlan}>Open the Scene Plan</button>
    </div>
  </>);
}

function Storylines({ data }: { data: any[] | null }) {
  return (<>
    <H>Where Did I Leave a Storyline?</H>
    {!data ? <Loading /> : data.length === 0 ? <p className="small muted">No storylines yet. Add them in the Story Brain, under Storylines, and connect the scene cards that move each one (advances).</p> : (
      <ul className="remind-people">
        {data.map((s) => (
          <li key={s.id}>
            <div className="remind-name"><b>{s.letter ? `${s.letter}: ` : ''}{s.title}</b>{s.state && <span className="small muted">{s.state}</span>}</div>
            <div className="remind-line">{s.last ? <>Last moved in <i>{s.last.title}</i>.</> : 'Has not moved yet at this point in the book.'}</div>
            <div className="small muted">{s.next ? <>Next planned: <i>{s.next.title}</i>.</> : s.moves ? 'No later scene is planned to move it yet.' : 'No scene card moves it yet.'}</div>
          </li>
        ))}
      </ul>
    )}
    <p className="small faint">From Narrative Zoom, Continuity checks, Storylines.</p>
  </>);
}

function Knows({ data }: { data: any }) {
  if (!data) return <><H>What Does She Know Right Now?</H><Loading /></>;
  if (!data.character) return <><H>What does my viewpoint character know right now?</H><p className="small muted">This scene has no viewpoint character yet, so there is no one to ask about. Set one in the scene plan, on its page 2, About it.</p></>;
  const n = data.character.title.split(' ')[0];
  return (<>
    <H>What does {n} know right now?</H>
    {data.knows.length === 0 ? <p className="small muted">Nothing on record yet that {n} has learned by this scene.</p> : (
      <ul className="remind-bullets">{data.knows.map((k: any, i: number) => <li key={i}><b>{k.how === 'knows' ? 'Knows' : k.how === 'suspects' ? 'Suspects' : 'Believes, wrongly'}:</b> {k.title}{k.since ? <span className="small muted"> (since {k.since})</span> : null}</li>)}</ul>
    )}
    {data.ahead.length > 0 && (<>
      <Label>Not yet. {n} learns these later</Label>
      <ul className="remind-bullets">{data.ahead.map((k: any, i: number) => <li key={i}>{k.title} <span className="small muted">(in {k.at})</span></li>)}</ul>
      <p className="small faint">Careful here: {n} can't act on these yet.</p>
    </>)}
    <p className="small faint">From Narrative Zoom, Continuity checks, Who knows what.</p>
  </>);
}

function Decided({ q, setQ, data, openRecord }: { q: string; setQ: (s: string) => void; data: any[] | null; openRecord: (id: string) => void }) {
  return (<>
    <H>What Did I Decide About…</H>
    <input type="search" className="remind-search" autoFocus placeholder="A name, a place, a word" aria-label="What Did I Decide About" value={q} onChange={(e) => setQ(e.target.value)} />
    {q.trim().length >= 2 && (!data ? <Loading /> : data.length === 0 ? <p className="small muted">Nothing Decided mentions "{q.trim()}". It may still be Developing, or not written down yet.</p> : (
      <ul className="remind-people">
        {data.map((d, i) => (
          <li key={i}>
            <div className="remind-name"><b>{d.record}</b><span className="small muted">{d.field}</span></div>
            <div className="remind-line st" data-s="established">{d.value}</div>
            <button className="btn link small" onClick={() => openRecord(d.elementId)}>Open in the Story Brain</button>
          </li>
        ))}
      </ul>
    ))}
    <p className="small faint">Only what you marked Decided, newest first.</p>
  </>);
}

function Promises({ data }: { data: any[] | null }) {
  return (<>
    <H>What Did I Promise the Reader?</H>
    {!data ? <Loading /> : data.length === 0 ? <p className="small muted">No setups planted yet. A clue in the Story Brain, connected to the scene card that plants it, shows here.</p> : (
      <ul className="remind-people">
        {data.map((c) => (
          <li key={c.id}>
            <div className="remind-name"><b>{c.title}</b></div>
            <div className="remind-line">Planted in <i>{c.planted.title}</i>.</div>
            <div className={c.paysOff ? 'small muted' : 'small remind-waiting'}>{c.paysOff ? <>Pays off in <i>{c.paysOff.title}</i>.</> : 'Still waiting for its payoff.'}</div>
          </li>
        ))}
      </ul>
    )}
    <p className="small faint">From Narrative Zoom, Continuity checks, Setups and payoffs.</p>
  </>);
}

function Next({ data }: { data: any }) {
  if (!data) return <><H>What Comes Next in My Plan?</H><Loading /></>;
  return (<>
    <H>What Comes Next in My Plan?</H>
    {data.beat && <p className="remind-line">This scene is on the <b>{data.beat.name}</b>{data.nextBeat ? <>. The next beat is the <b>{data.nextBeat.name}</b>.</> : '.'}</p>}
    {data.cards.length === 0 ? <p className="small muted">No planned scene is waiting after this one. Your plan in Narrative Zoom is where new scene cards go.</p> : (<>
      <Label>Planned, not written yet</Label>
      <ol className="remind-bullets">{data.cards.map((c: any) => <li key={c.id}>{c.title}{c.beat && <span className="small muted"> ({c.decided ? '' : 'might go at '}{c.beat})</span>}</li>)}</ol>
      <p className="small faint">Write any of them from the Binder, under Planned, not written yet.</p>
    </>)}
  </>);
}

function Beat({ data, showBeat }: { data: any; showBeat: (id: string) => void }) {
  if (!data) return <><H>What Does This Beat Need?</H><Loading /></>;
  const b = data.brody;
  return (<>
    <H>What Does This Beat Need? {data.name}</H>
    {b ? (<>
      <p className="small muted">{b.goes}{b.size ? ` ${b.size === 'single' ? 'One scene or one chapter.' : 'Several scenes or chapters.'}` : ''}</p>
      <p className="remind-line">{b.does}</p>
      {b.teach.length > 0 && <ul className="remind-bullets">{b.teach.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}
      {b.checklist.length > 0 && (<><Label>Questions to Check It</Label><ul className="remind-bullets">{b.checklist.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></>)}
    </>) : data.description ? <p className="remind-line">{data.description}</p> : <p className="small muted">This beat has no teaching of its own yet. Its page in Narrative Zoom holds what you wrote about it.</p>}
    {data.test && <p className="small"><b>The test:</b> {data.test}</p>}
    <div className="remind-links"><button className="btn link small" onClick={() => showBeat(data.id)}>Open This Beat in Narrative Zoom</button></div>
    {b && <p className="small faint">Drawn from Jessica Brody's Save the Cat! Writes a Novel, in {BRAND.name}'s own words.</p>}
  </>);
}

function BeatList({ data, pick }: { data: any[] | null; pick: (id: string) => void }) {
  return (<>
    <H>Remind Me About a Beat…</H>
    {!data ? <Loading /> : (
      <ul className="remind-beats">{data.map((b) => <li key={b.id} className={b.sub ? 'sub' : undefined}><button className="remind-q" onClick={() => pick(b.id)}>{b.name}</button></li>)}</ul>
    )}
  </>);
}

const SCENE_TEACH: [string, string, string][] = [
  ['purpose', 'What This Scene Must Do', 'The job it does for the book. If you cut it, what would the story lose? A scene with no job is the first one an editor cuts.'],
  ['objective', "The Viewpoint Character's Objective", 'What they want in this scene, here and now. A scene where nobody wants anything drifts.'],
  ['conflict', 'The Conflict', 'Who or what is in the way, what each side wants, and who wins. Without opposition, nothing is earned.'],
  ['outcome', 'Intended Outcome or Change', 'How things stand differently when it ends. Something has to be different, or the scene only marks time.'],
  ['stake', "What's at Stake in This Scene", 'What this scene puts at risk. The values ride on it.'],
  ['value_start', 'Opening Value', 'Where the stake stands as the scene opens, and whether it stands well (+) or badly (-).'],
  ['value_end', 'Ending Value', 'Every scene turns: a + that ends -, or a - that ends +. When the value ends where it began, something more can happen here.'],
  ['turning_point', 'What Turns It', 'The action someone takes, or the revelation someone learns, at the moment the value changes.'],
];

function SceneWork({ data, onShowPlan }: { data: any; onShowPlan: () => void }) {
  return (<>
    <H>What Makes a Scene Work?</H>
    <p className="remind-line">A scene is a stretch of story where someone wants something, meets opposition, and comes out changed. The scene plan asks it in these questions. Under each is what you answered for this scene.</p>
    {!data ? <Loading /> : (
      <ul className="remind-people">
        {SCENE_TEACH.map(([k, label, why]) => (
          <li key={k}>
            <div className="remind-name"><b>{label}</b></div>
            <div className="small muted">{why}</div>
            <div className="remind-line remind-yours">{data.answers[k] ?? <span className="faint">Not answered for this scene yet.</span>}</div>
          </li>
        ))}
      </ul>
    )}
    <div className="remind-links"><button className="btn link small" onClick={onShowPlan}>Open the Scene Plan</button></div>
  </>);
}

function Names({ data, openRecord }: { data: any[] | null; openRecord: (id: string) => void }) {
  const named = (data ?? []).filter((c) => c.names.length);
  return (<>
    <H>Who Goes by What Name?</H>
    {!data ? <Loading /> : named.length === 0 ? <p className="small muted">No other names yet. On a character's record, Also Called holds every name they go by, who uses it and how: a nickname, a family title such as Big Mama or Auntie, a name only one person uses.</p> : (
      <ul className="remind-people">
        {named.map((c) => (
          <li key={c.id}>
            <div className="remind-name"><b>{c.title}</b></div>
            {c.names.map((n: any) => <div key={n.name} className="remind-line"><b>{n.name}</b>{n.who ? `, by ${n.who}` : ''}{n.how ? `: ${n.how}` : ''}</div>)}
            <button className="btn link small" onClick={() => openRecord(c.id)}>Open in the Story Brain</button>
          </li>
        ))}
      </ul>
    )}
  </>);
}

function When({ data, openRecord }: { data: any; openRecord: (id: string) => void }) {
  if (!data) return <><H>When Is This?</H><Loading /></>;
  const any = data.day || data.date || data.year || data.timeOfDay || data.season;
  return (<>
    <H>When Is This?</H>
    <Label>{data.scene}</Label>
    {!data.planned ? <p className="small muted">This scene has no scene card yet, so it has no place on the story clock. Make its card from the Scene Plan, and fill in When It Happens.</p> : !any ? <p className="small muted">When It Happens is still blank on this scene's card: the day, the date, the year, the time of day.</p> : (
      <dl className="remind-facts">
        {data.day && <><dt>{data.clock ? `Day (${data.clock})` : 'Day in the Story'}</dt><dd>{data.day}</dd></>}
        {data.date && <><dt>Date</dt><dd>{data.date}</dd></>}
        {data.year && <><dt>Year</dt><dd>{data.year}</dd></>}
        {data.timeOfDay && <><dt>Time of Day</dt><dd>{data.timeOfDay}</dd></>}
        {data.season && <><dt>Season</dt><dd>{data.season}</dd></>}
      </dl>
    )}
    {data.era && <p className="small">The book's time: {data.era}.</p>}
    {data.ages.length > 0 && (<>
      <Label>How Old Everyone Is Here</Label>
      <ul className="remind-people">{data.ages.map((p: any) => <li key={p.id}><b>{p.title}</b>: {p.age != null ? p.age : <span className="faint">no age yet (add Year Born on their record, and a Year on this scene)</span>} {p.age != null && <button className="btn link small" onClick={() => openRecord(p.id)}>Open</button>}</li>)}</ul>
    </>)}
  </>);
}

/** Remind Me in a room other than the Writing Room: the room's own questions, each opening in a peek beside the
 *  room, so she never loses her place. Answers are read for the scene she was last on. */
export function RoomRemind({ ctx, topics, label }: { ctx: Ctx; topics: Topic[]; label?: string }) {
  const [scene, setScene] = useState<string | null>(ctx.currentSceneId);
  const [open, setOpen] = useState<Topic | null>(null);
  useEffect(() => {
    if (ctx.currentSceneId) { setScene(ctx.currentSceneId); return; }
    api.get(`/api/projects/${ctx.projectId}/outline`).then((o: any) => setScene(o.chapters?.flatMap((c: any) => c.scenes)[0]?.id ?? null)).catch(() => {});
  }, [ctx.projectId, ctx.currentSceneId]);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  if (!scene) return null;
  return (
    <nav className="room-remind small" aria-label={label ?? 'Remind Me'}>
      <span className="room-remind-label">Remind Me</span>
      {topics.filter((t) => (FOR_KIND[V().kind] ?? FOR_KIND.novel!).includes(t)).map((t) => <button key={t} className="btn link small" onClick={() => setOpen(t)}>{t === 'characters' && V().kind !== 'novel' ? 'Who Is in This Book?' : QUESTIONS[t]}</button>)}
      {open && (
        <aside className="remind-peek" aria-label="Remind Me">
          <button className="btn link small remind-peek-close" onClick={() => setOpen(null)}>Close</button>
          <RemindMe key={open} ctx={ctx} sceneId={scene} onShowPlan={() => { setOpen(null); ctx.go('write'); }} topics={topics} startAt={open} />
        </aside>
      )}
    </nav>
  );
}

/** High Beam (hers): while drafting, the page lights only the next stretch of road. High Beam is the deliberate
 *  look further ahead: what comes next in the plan, where each storyline stands, what is still promised. Then dip back. */
export function HighBeam({ ctx, sceneId }: { ctx: Ctx; sceneId: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  return (<>
    <button className="btn link small" aria-pressed={open} title="See further down the road, then dip back to the page" onClick={() => setOpen(!open)}>High Beam</button>
    {open && (
      <aside className="remind-peek" aria-label="High Beam">
        <button className="btn link small remind-peek-close" onClick={() => setOpen(false)}>Dip Back to the Page</button>
        <RemindMe ctx={ctx} sceneId={sceneId} onShowPlan={() => setOpen(false)} topics={roomTopics(['next', 'storylines', 'promises', 'beat'], ['chapter', 'next', 'decided'], ['arguing', 'due', 'unchecked'])} startAt={roomTopics(['next'], ['chapter'], ['arguing'])[0]} title="High Beam" />
      </aside>
    )}
  </>);
}
