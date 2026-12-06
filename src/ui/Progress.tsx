import { BRAND } from '../brand';
import { openAtPage } from './Pages';
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { doorClosed } from '../core/goals';
import { Recap } from './Ink';
import { PushLine } from './PushTrack';
import { V } from './vocab';

// Drafting progress on Where was I?: the shape of the book, drawn in one pen line. Ink for what she
// has written, pencil for what is ahead, a tick where each day ended, a wingback chair for a rest day
// she set, the beats of her sheet written along it, and the figures underneath in plain numbers.

const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
const n = (x: number) => x.toLocaleString();
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' });
const monthOf = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', timeZone: 'UTC' });

export function DraftingProgress({ ctx }: { ctx: Ctx }) {
  const [r, setR] = useState<any>(null);
  const load = () => api.get(`/api/projects/${ctx.projectId}/progress${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`).then(setR).catch(() => setR(null));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;

  const name = r.push?.name || (r.push ? 'Your writing push' : monthOf(r.today));
  const daily: number | null = r.dailyGoal;
  const top = Math.max(daily ?? 0, ...r.days.map((d: any) => Math.max(d.words, d.goal ?? 0)), 1);
  const rest = (d: any) => d.set && d.goal === 0;
  const markOf = (d: any) => d.future ? (rest(d) ? 'rest' : 'future') : d.words <= 0 ? (rest(d) ? 'rest' : 'blank') : d.goal == null || d.words >= d.goal ? 'ink' : 'pencil';
  const said = (d: any) => {
    const set = d.set ? (d.goal === 0 ? ', a rest day you set' : `, a day you set at ${n(d.goal)}`) : '';
    if (d.future) return `${longDay(d.day)}, still ahead${set}`;
    return `${longDay(d.day)}${d.today ? ' (today)' : ''}: ${d.words < 0 ? `${n(-d.words)} words cut` : `${n(d.words)} words`}${d.goal ? (d.words >= d.goal ? ', goal met' : ` of ${n(d.goal)}`) : ''}${set}`;
  };

  return (
    <section className="drafting" aria-labelledby="drafting-h">
      <h3 id="drafting-h">{name}</h3>

      {r.status === 'ahead' ? (
        <>
          <p className="drafting-lead">{name} starts {r.daysLeft === 0 ? 'today' : `on ${longDay(r.start)}`}.{r.goal ? ` ${n(r.goal)} words in ${r.days.length} days is about ${n(r.perDayNeeded)} a day${r.setDays.length ? ' on the days you have not set' : ''}.` : ''}</p>
          {/* Until the push begins, today still counts and is still shown. */}
          <p className="small muted" style={{ margin: '0 0 0.75rem' }}>Today, {n(Math.max(0, r.todayWords))} words. The line below fills in once {name} begins.</p>
        </>
      ) : r.status === 'ended' ? (
        r.push ? null : <p className="drafting-lead">{name} is done: <b>{n(r.total)}</b> words{r.goal ? ` of ${n(r.goal)}` : ''}.</p>
      ) : (
        <p className="drafting-lead">{r.paused
          ? <>{name} is paused until {longDay(r.paused.back)}. Nothing is asked of you today.{r.todayWords > 0 ? <> You wrote <b>{n(r.todayWords)}</b> words anyway, and they count toward it.</> : ''} <button className="btn link small" onClick={() => void api.post(`/api/projects/${ctx.projectId}/push/resume`, {}).then(() => ctx.refreshProject()).then(load)}>Come Back Now</button></>
          : daily === 0 && r.todaySet
          ? <>Today is a rest day you set.{r.todayWords > 0 ? <> You wrote <b>{n(r.todayWords)}</b> words anyway, and they all count.</> : ''}</>
          : daily === 0 && r.push?.words && r.remaining > 0 ? <>Today, <b>{n(Math.max(0, r.todayWords))}</b> words. Your set days cover what is left, so today is yours to spend.</>
          : r.push && daily ? <>Today's share of {name} is {n(daily)} words. You've written <b>{n(Math.max(0, r.todayWords))}</b>{r.todayWords >= daily ? ', so today is done.' : '.'}</>
          : <>Today, <b>{n(Math.max(0, r.todayWords))}</b> words{daily ? <> of your {n(daily)}</> : ''}.{daily && r.todayWords >= daily ? ' The day’s goal is met.' : ''}</>}</p>
      )}

      {r.status === 'ended' && r.push ? <Recap ctx={ctx} r={r} name={name} />
        : r.push && r.goal ? <><span className="push-name" aria-hidden="true">Push Progress</span><PushLine r={r} name={name} said={said} /></> : null}
      {/* The days in words, for a screen reader: the drawing says the same thing in ink. */}
      <ol className="sr-only" aria-label={`Words each day, ${longDay(r.start)} to ${longDay(r.end)}`}>
        {r.days.map((d: any) => <li key={d.day} data-mark={markOf(d)} data-today={d.today || undefined} aria-label={said(d)}>{said(d)}</li>)}
      </ol>

      <dl className="drafting-figures">
        {r.status !== 'ahead' && <div><dt>{r.push ? 'So Far' : `${monthOf(r.today)} So Far`}</dt><dd>{n(r.total)}{r.goal ? <span className="muted"> of {n(r.goal)}</span> : null} words</dd></div>}
        {r.status === 'running' && r.goal ? (
          <div><dt>To Finish on Time</dt><dd>{r.remaining === 0 ? 'Done. Everything now is extra.'
            : r.perDayNeeded == null && r.shortfall > 0 ? <>Your set days leave {n(r.shortfall)} words with no day to write them. Raise a set day or clear one.</>
            : !r.perDayNeeded ? <>Your set days cover what is left.</>
            : daily != null && r.todayWords >= daily && r.afterToday ? <>about {n(r.afterToday.perDay)} a day after today<span className="muted">, {r.afterToday.days} day{r.afterToday.days === 1 ? '' : 's'} left{r.setDays.some((x: any) => x.day > r.today) ? ', counting the days you set' : ''}</span></>
            : <>about {n(r.perDayNeeded)} a day<span className="muted">, {r.daysLeft} day{r.daysLeft === 1 ? '' : 's'} left{r.setDays.length ? ', counting the days you set' : ''}</span></>}</dd></div>
        ) : null}
        {r.status === 'running' && r.behind != null && r.remaining !== 0 && Math.abs(r.behind) >= 50 ? (
          <div><dt>Against the Plan</dt><dd>{r.behind > 0 ? <>{n(r.behind)} behind<span className="muted">, spread over the days ahead</span></> : <>{n(-r.behind)} ahead</>}</dd></div>
        ) : null}
        {r.status !== 'ahead' && <div><dt>Days in a Row</dt><dd>{r.streak === 0 ? <span className="muted">Starts with your next words</span> : n(r.streak)}</dd></div>}
        {!r.push && (V().kind === 'publication'
          ? <div><dt>Every Issue So Far</dt><dd>{n(r.bookWords)} words</dd></div>
          : <div><dt>The Whole Book</dt><dd>{n(r.bookWords)}{r.targetWords ? <span className="muted"> of {n(r.targetWords)}</span> : null} words</dd></div>)}
      </dl>

      {r.push?.words && r.status !== 'ended' && !r.paused ? <SetDays ctx={ctx} r={r} onChanged={() => void load()} /> : null}
      {r.push && r.status !== 'ended' && (
        doorClosed(ctx.settings)
          ? <p className="small door-note" style={{ margin: '0.5rem 0 0' }}>The door is closed through {longDay(ctx.settings.doorClosedUntil)}. Nothing judges the draft until then.</p>
          : <p className="small" style={{ margin: '0.5rem 0 0' }}><button className="btn link small" onClick={() => void api.patch(`/api/projects/${ctx.projectId}/settings`, { doorClosedUntil: r.end }).then(() => ctx.refreshProject())}>Close the Door Through {longDay(r.end)}</button> <span className="muted">Nothing judges the draft until then. Change it in Settings.</span></p>
      )}

      {!daily && !r.push && (
        <p className="small muted">Set a daily word goal, or a writing push such as November, and this shows how you are tracking. <button className="btn link small" onClick={() => { openAtPage(`settings:${ctx.projectId}`, 1); ctx.go('settings'); }}>Settings</button></p>
      )}
    </section>
  );
}

/** Days she sets herself: a lighter day, a rest day, or a bigger one. The rest of the push takes up the difference. */
function SetDays({ ctx, r, onChanged }: { ctx: Ctx; r: any; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState<string>(r.today >= r.start ? r.today : r.start);
  const [words, setWords] = useState('500');
  const [error, setError] = useState('');
  async function put(d: string, w: number | null) {
    setError('');
    try { await api.put(`/api/projects/${ctx.projectId}/day-goal`, { day: d, words: w }); await ctx.refreshProject(); onChanged(); setOpen(false); }
    catch (e) { setError((e as Error).message); }
  }
  const first = r.today >= r.start ? r.today : r.start;
  return (
    <div className="set-days">
      {r.setDays.length > 0 && (
        <ul className="small" aria-label="Days You Set">
          {r.setDays.map((x: any) => (
            <li key={x.day}>{longDay(x.day)}: {x.words === 0 ? 'rest day' : `${n(x.words)} words`} <button className="btn link small" aria-label={`Clear ${longDay(x.day)}`} onClick={() => void put(x.day, null)}>Clear</button></li>
          ))}
        </ul>
      )}
      {!open ? (
        <button className="btn link small" onClick={() => setOpen(true)}>Set a Lighter Day</button>
      ) : (
        <div className="row small" role="group" aria-label="Set a Day">
          <label className="row">Day <input type="date" value={day} min={first} max={r.end} onChange={(e) => setDay(e.target.value)} style={{ width: 'auto' }} /></label>
          <label className="row">Words <input type="number" min={0} step={50} value={words} onChange={(e) => setWords(e.target.value)} style={{ width: '6rem' }} /></label>
          <button className="btn small" disabled={!day || words === '' || Number(words) < 0} onClick={() => void put(day, Math.round(Number(words)))}>Set It</button>
          <button className="btn link small" onClick={() => void put(day, 0)}>Make It a Rest Day</button>
          <button className="btn link small" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
      {open && <p className="small muted" style={{ margin: '0.4rem 0 0' }}>That day's goal becomes your number, and the days you have not set share the difference. Nothing is held against you.</p>}
      {error && <div className="notice error small" role="alert">{error}</div>}
    </div>
  );
}

/**
 * The book map, at the top of Where was I?: the whole book as one pen line from its first word to THE END,
 * across the width of the page, the beats of her sheet where they fall: in ink once written in, in pink where
 * she is writing now, in pencil ahead. No push appears here: a push is its own measure, below.
 */
/** Where Was I?'s line to The Living Mosaic, with the draft's finish beside it. (Your Book Map was here; it is gone,
 *  because it asked every writer to follow one beat sheet. Progress now lives in The Living Mosaic.) */
export function BookMap({ ctx }: { ctx: Ctx }) {
  const [grew, setGrew] = useState<{ count: number } | null | undefined>(undefined);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const loadDrafts = () => api.get(`/api/projects/${ctx.projectId}/drafts`).then(setDrafts).catch(() => setDrafts([]));
  useEffect(() => {
    void loadDrafts();
    api.get(`/api/projects/${ctx.projectId}/mosaic${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`).then((m: any) => setGrew(m.grewToday ?? null)).catch(() => setGrew(null));
  }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const title = ctx.project?.title || `your ${V().project}`;
  const pub = V().kind === 'publication';
  const current = drafts.find((d) => !d.completed_at);
  const finished = drafts.filter((d) => d.completed_at).sort((a, b) => String(b.completed_at).localeCompare(String(a.completed_at)))[0];
  const daysSince = finished ? (Date.now() - Date.parse(finished.completed_at)) / 86_400_000 : Infinity;
  async function finish() {
    setError('');
    try { await api.post(`/api/projects/${ctx.projectId}/drafts/complete`, {}); setConfirming(false); await loadDrafts(); await ctx.refreshProject(); }
    catch (e) { setError((e as Error).message); }
  }
  return (
    <section className="book-map" aria-label="Your Story Taking Shape">
      {finished && daysSince < 7 && (
        <div className="finished-note" role="status">
          <p className="finished-title">You did it!</p>
          <p className="coach-body">You finished the {String(finished.name).toLowerCase()} of <span className="finished-book">{title}</span>, and I couldn't be more proud. Your hard work and commitment paid off. Way to go!</p>
          <p className="small muted" style={{ margin: '0.4rem 0 0' }}>Finished {longDay(String(finished.completed_at).slice(0, 10))}, {n(finished.words ?? 0)} words. Your pages are kept as they stood; the {String(current?.name ?? 'next draft').toLowerCase()} begins where they are.</p>
        </div>
      )}
      <div className="map-foot">
        {grew !== undefined && (
          <p className="mosaic-line">
            {grew ? <>Your mosaic grew by {n(grew.count)} piece{grew.count === 1 ? '' : 's'} today. </> : pub ? <>Every piece you write and every issue you send takes its place in your mosaic. </> : <>Every decision you make takes its place in your mosaic. </>}
            <button className="btn link" onClick={() => ctx.go('mosaic')}>{V().kind === 'novel' ? 'See Your Story Taking Shape' : `See Your ${V().Project} Taking Shape`}</button>
          </p>
        )}
        {!pub && current && !confirming && !(finished && daysSince < 7) && (
          <button className="btn link small" title={`Only when it's true: you have written the last ${V().scene}, and this draft of the ${V().project} is complete.`} onClick={() => setConfirming(true)}>I Finished This Draft</button>
        )}
      </div>
      {confirming && current && (
        <div className="finish-confirm" role="group" aria-label="Finish This Draft">
          <p className="small" style={{ margin: '0 0 0.5rem' }}>Mark the {String(current.name).toLowerCase()} of <em>{title}</em> finished? Click yes only if it's true: you have written the last {V().scene}, and this draft of the {V().project} is now complete. Every page is kept exactly as it stands, the next draft begins, and nothing in your manuscript changes. If you change your mind, you can reopen it from <button className="btn link small" onClick={() => ctx.go('drafts')}>Drafts</button>.</p>
          <div className="row small">
            <button className="btn small write" onClick={() => void finish()}>Yes, I'm Finished With This Draft</button>
            <button className="btn link small" onClick={() => setConfirming(false)}>Not Yet</button>
          </div>
          {error && <div className="notice error small" role="alert">{error}</div>}
        </div>
      )}
    </section>
  );
}
