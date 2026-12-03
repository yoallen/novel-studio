// The Sounding Board's part of New on Your Pages (Yolanda, 2026-12-02 and 12-03).
// In the panel beside the page: whose eyes a chapter is in (only when she has not said), where her pages went another
// way from her plan, what her pages answered, a count of everything else with Go Through Them, and the words
// mentioned in passing. In Suggestions Waiting: everything from her pages, grouped, each with the words it came from.
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { openAtPage } from './Pages';
import { told } from './brainAdd';
import { EDITION_ID } from '../edition';

const MOSAIC = EDITION_ID === 'mosaic';

export interface Narrator { chapterId: string; chapterTitle: string; candidates: { id: string; title: string }[]; quote: string }
export interface PageReading { state: string; why?: string; narrators: Narrator[]; offers: any[]; passing: string[] }

/** The groups, in the order she sees them, with their names on screen. */
export const GROUPS: { key: string; title: string; one: string; many: string }[] = [
  { key: 'another_way', title: 'Your Pages Went Another Way', one: 'place your pages went another way', many: 'places your pages went another way' },
  { key: 'answered', title: 'Your Pages Answered These', one: 'answer for your plan', many: 'answers for your plan' },
  { key: 'new_character', title: 'New Characters', one: 'new character', many: 'new characters' },
  { key: 'new_place', title: 'New Places', one: 'new place', many: 'new places' },
  { key: 'new_object', title: 'New Objects', one: 'new object', many: 'new objects' },
  { key: 'other_name', title: 'Other Names for People You Have', one: 'other name for someone you have', many: 'other names for people you have' },
  { key: 'fact', title: 'Facts About What You Have', one: 'fact about something you have', many: 'facts about what you have' },
  { key: 'belief', title: 'What Your Characters Believe', one: 'belief one character holds', many: 'beliefs your characters hold' },
  { key: 'thread', title: 'Threads', one: 'thread', many: 'threads' },
  { key: 'question', title: 'Questions', one: 'question', many: 'questions' },
  { key: 'plan_met', title: 'Your Pages Did What the Plan Asks', one: 'place your pages did what the plan asks', many: 'places your pages did what the plan asks' },
];
const IN_PANEL = new Set(['another_way', 'answered']);

const plain = (v: unknown) => (v && typeof v === 'object' && 'value' in (v as object) ? String((v as { value: unknown }).value ?? '') : String(v ?? ''));
/** A quote inside the quote marks: its own double quotes become single ones, as in print. */
const inner = (q: string) => q.replace(/(^|[\s(\[\u2014-])["“]/g, '$1‘').replace(/["”]/g, '’');
const Quote = ({ p }: { p: any }) => (
  <div className="small faint">From your pages{p.target.bornIn?.title ? `, ${p.target.bornIn.title}` : ''}: &ldquo;{inner(String(p.target.quote))}&rdquo;</div>
);

/** What one offer says, in plain words. */
function offerText(p: any) {
  const t = p.target, a = p.after ?? {};
  switch (t.group) {
    case 'another_way': return <>For {t.elementTitle}, {t.fieldLabel}, your plan says: {plain(p.before)}. Your pages: <strong>{plain(a)}</strong>.</>;
    case 'answered': return <>Your plan leaves {t.elementTitle}, {t.fieldLabel} open. Your pages: <strong>{plain(a)}</strong>.</>;
    case 'new_character': case 'new_place': case 'new_object': return <><strong>{a.title}</strong>{a.body ? `. ${a.body}` : ''}</>;
    case 'other_name': return <><strong>{a.name}</strong>: {a.who ? `what ${a.who} calls ${t.elementTitle}` : `another name for ${t.elementTitle}`}{a.how ? `. ${a.how}` : ''}</>;
    case 'fact': return <>{plain(a)} <span className="faint">({t.elementTitle}, {t.fieldLabel})</span></>;
    case 'belief': return <>What {t.elementTitle} believes: {plain(a)}</>;
    case 'plan_met': return <>For {t.elementTitle}, {t.fieldLabel}: {String(a.text ?? '')}</>;
    default: return <>{a.title}{a.body && a.body !== a.title ? <><br /><span className="small">{String(a.body).replace(a.title, '').trim()}</span></> : null}</>;
  }
}

/** The right buttons for each kind of offer. Every answer is final for that offer; nothing comes back once answered. */
function OfferButtons({ ctx, p, onDone }: { ctx: Ctx; p: any; onDone: () => void }) {
  const [error, setError] = useState('');
  const go = (f: () => Promise<unknown>, said?: string) => async () => { setError(''); try { await f(); if (said) told(said); onDone(); } catch (e) { setError((e as Error).message); } };
  const accept = (status: 'established' | 'developing', said?: string) => go(() => api.post(`/api/proposals/${p.id}/accept`, { status }), said);
  const later = p.status !== 'deferred' && <button className="btn small" onClick={go(() => api.post(`/api/proposals/${p.id}/decide`, { status: 'deferred' }))}>Not Yet</button>;
  const no = <button className="btn small" onClick={go(() => api.post(`/api/proposals/${p.id}/decide`, { status: 'rejected' }))}>No</button>;
  const g = p.target.group;
  const kindWord = g === 'new_character' ? 'Character' : g === 'new_place' ? 'Place' : 'Object';
  return (
    <>
      <div className="row" style={{ marginTop: '0.3rem' }}>
        {g === 'another_way' && <>
          <button className="btn small write" onClick={go(() => api.post(`/api/proposals/${p.id}/plan`, { answer: 'update' }), `Your plan now follows your pages.`)}>Update the Plan</button>
          <button className="btn small" onClick={go(() => api.post(`/api/proposals/${p.id}/plan`, { answer: 'keep' }))}>Keep the Plan</button>
          <button className="btn small" onClick={go(() => api.post(`/api/proposals/${p.id}/plan`, { answer: 'unsure' }), 'Kept as a question in your Story Brain.')}>I'm Not Sure Yet</button>
        </>}
        {g === 'answered' && <><button className="btn small write" onClick={accept('established', `Recorded for ${p.target.elementTitle}.`)}>Record It</button>{later}</>}
        {(g === 'new_character' || g === 'new_place' || g === 'new_object') && <><button className="btn small write" onClick={accept('established', `${p.after?.title} is in your Story Brain.`)}>Add This {kindWord}</button>{later}{no}</>}
        {g === 'other_name' && <><button className="btn small write" onClick={accept('established', `Added to ${p.target.elementTitle}, Also Called.`)}>Add to Also Called</button>{later}{no}</>}
        {(g === 'fact' || g === 'belief') && <>
          {!MOSAIC && <button className="btn small write" onClick={accept('established', `Recorded for ${p.target.elementTitle}.`)}>Record It</button>}
          <button className="btn small" onClick={accept('developing', `Kept for ${p.target.elementTitle}, still developing.`)}>I'll Think About It</button>{later}{no}
        </>}
        {(g === 'thread' || g === 'question') && <><button className="btn small write" onClick={accept('established', 'Added to Questions and Ideas.')}>Add to Questions and Ideas</button>{later}{no}</>}
        {g === 'plan_met' && <button className="btn small" onClick={accept('established')}>Good to Know</button>}
      </div>
      {g === 'another_way' && <p className="small faint" style={{ margin: '0.35rem 0 0' }}>I'm Not Sure Yet becomes a question in your Story Brain, still open.</p>}
      {error && <p className="notice error small" role="alert">{error}</p>}
    </>
  );
}

/** Whose eyes a chapter is in, asked only when she has not said. Her answer is kept with the chapter, so it is asked once. */
function WhoseEyes({ ctx, n, onDone }: { ctx: Ctx; n: Narrator; onDone: () => void }) {
  const [who, setWho] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [chars, setChars] = useState<any[]>([]);
  const [other, setOther] = useState(false);
  useEffect(() => { if (other) api.get(`/api/projects/${ctx.projectId}/elements`).then((x: any[]) => setChars(x.filter((c) => c.kind === 'character'))).catch(() => {}); }, [other, ctx.projectId]);
  async function save(person: string | null) {
    try { await api.put(`/api/chapters/${n.chapterId}/narrator`, { povElementId: who, person }); told(`${n.chapterTitle} is in ${[...n.candidates, ...chars].find((c) => c.id === who)?.title ?? 'their'} eyes.`); onDone(); }
    catch (e) { setError((e as Error).message); }
  }
  return (
    <div className="found-eyes">
      <h3>Whose Eyes Is {n.chapterTitle} In?</h3>
      <p className="small" style={{ margin: '0.4rem 0' }}>You haven't said yet, so the Sounding Board offered nothing told as "I" from this chapter.{n.quote ? <> It begins: &ldquo;{n.quote}&rdquo;</> : null}</p>
      {!who ? (
        <div className="row">
          {n.candidates.map((c) => <button key={c.id} className="btn small" onClick={() => setWho(c.id)}>{c.title}</button>)}
          {!other ? <button className="btn link small" onClick={() => setOther(true)}>Someone Else</button> : (
            <select aria-label="Someone Else" defaultValue="" onChange={(e) => e.target.value && setWho(e.target.value)}>
              <option value="">Choose a character</option>
              {chars.filter((c) => !n.candidates.some((x) => x.id === c.id)).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          )}
        </div>
      ) : (
        <>
          <p className="small" style={{ margin: '0.4rem 0' }}>Told in</p>
          <div className="row">
            {/* The same four the book's setup offers, kept in the same words. */}
            {['First person', 'Second person', 'Third person limited', 'Third person omniscient'].map((x) => <button key={x} className="btn small" onClick={() => void save(x)}>{x.replace(/\b\w/g, (c) => c.toUpperCase())}</button>)}
            <button className="btn link small" onClick={() => void save(null)}>Just the Name</button>
          </div>
        </>
      )}
      {error && <p className="notice error small" role="alert">{error}</p>}
    </div>
  );
}

/** Open Suggestions Waiting on the page of offers from her pages. */
export function openPageOffers(ctx: Ctx) {
  openAtPage(`suggest:${ctx.projectId}`, 0);
  try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'suggestions' })); } catch { /* ignore */ }
  ctx.go('brain');
}

/** The Sounding Board's part of the panel. */
export function SoundingBoardFound({ ctx, reading, onChanged }: { ctx: Ctx; reading: PageReading; onChanged: () => void }) {
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [passingGone, setPassingGone] = useState(false);
  const [offers, setOffers] = useState<any[]>(reading.offers);
  useEffect(() => setOffers(reading.offers), [reading]);
  const refresh = () => { api.get(`/api/projects/${ctx.projectId}/found/waiting`).then(setOffers).catch(() => {}); onChanged(); };
  const narrators = reading.narrators.filter((n) => !asked.has(n.chapterId));
  const inPanel = (g: string) => offers.filter((p) => p.target.group === g);
  const rest = GROUPS.filter((g) => !IN_PANEL.has(g.key)).map((g) => ({ g, n: offers.filter((p) => p.target.group === g.key).length })).filter((x) => x.n);
  async function notNames() { for (const n of reading.passing) await api.post(`/api/projects/${ctx.projectId}/found/not-a-name`, { name: n }); setPassingGone(true); told('None of those will be offered as names again.'); }

  return (
    <>
      {narrators.map((n) => <WhoseEyes key={n.chapterId} ctx={ctx} n={n} onDone={() => setAsked((s) => new Set([...s, n.chapterId]))} />)}
      {GROUPS.filter((g) => IN_PANEL.has(g.key) && inPanel(g.key).length).map((g) => (
        <div key={g.key}>
          <h3>{g.title}</h3>
          <ul className="found-offers">
            {inPanel(g.key).map((p) => <li key={p.id}><p className="small" style={{ margin: '0.4rem 0 0' }}>{offerText(p)}</p><Quote p={p} /><OfferButtons ctx={ctx} p={p} onDone={refresh} /></li>)}
          </ul>
        </div>
      ))}
      {rest.length > 0 && (
        <>
          <h3>Also on Your Pages</h3>
          <p className="small" style={{ margin: '0.4rem 0' }}>{rest.map(({ g, n }) => `${n} ${n === 1 ? g.one : g.many}`).join(', ')}.</p>
          <div className="row"><button className="btn" onClick={() => openPageOffers(ctx)}>Go Through Them</button></div>
        </>
      )}
      {reading.passing.length > 0 && !passingGone && (
        <>
          <p className="small muted" style={{ margin: '1.4rem 0 0.3rem' }}>Mentioned in passing, not people or places: {reading.passing.join(', ')}.</p>
          <div className="row"><button className="btn link small" onClick={() => void notNames()}>None of These Are Names</button></div>
        </>
      )}
    </>
  );
}

/** Everything from her pages, grouped, on its own page of Suggestions Waiting. */
export function PageOffersList({ ctx, items, onDone, flat }: { ctx: Ctx; items: any[]; onDone: () => void; flat?: boolean }) {
  if (!items.length) return <p className="muted small">None waiting.</p>;
  // On a record, one short list without group headings.
  if (flat) return <ul className="list">{items.map((p) => <li key={p.id}><div className="st" data-s="proposed">{offerText(p)}</div><Quote p={p} /><OfferButtons ctx={ctx} p={p} onDone={onDone} /></li>)}</ul>;
  return (
    <>
      {GROUPS.map((g) => {
        const list = items.filter((p) => p.target.group === g.key);
        if (!list.length) return null;
        return (
          <section key={g.key} className="page-offers">
            <h2>{g.title}</h2>
            <ul className="list">
              {list.map((p) => (
                <li key={p.id}>
                  <div className="st" data-s="proposed">{offerText(p)}</div>
                  <Quote p={p} />
                  {p.status === 'deferred' && <div className="small faint">You said not yet.</div>}
                  <OfferButtons ctx={ctx} p={p} onDone={onDone} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
