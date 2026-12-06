import { useEffect, useState } from 'react';
import type { Ctx, View } from './App';
import { LESSONS, ROOM_NAMES, lessonsFor, type Room, type Lesson } from './howto';

// Common Things You Can Do Here: one quiet line in each room that folds open into jobs in a writer's words.
// A job opens the How To view, apart from the room so the room stays uncluttered. Show Me in the Room goes back,
// and the coach's pen points at the real button.

const KEY = 'ns-howto';
const SHOW = 'ns-showme';

export function CommonThings({ ctx, room }: { ctx: Ctx; room: Room }) {
  const jobs = lessonsFor(room);
  const open = (l: Lesson) => { try { sessionStorage.setItem(KEY, l.key); } catch { /* fine */ } ctx.go('howto'); };
  return (
    <details className="common-things">
      <summary>Common Things You Can Do Here</summary>
      <ul>{jobs.map((l) => <li key={l.key}><button className="btn link small" onClick={() => open(l)}>{l.job}</button></li>)}</ul>
    </details>
  );
}

export function HowToView({ ctx }: { ctx: Ctx }) {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) ?? LESSONS[0]!.key; } catch { return LESSONS[0]!.key; } });
  const l = LESSONS.find((x) => x.key === key) ?? LESSONS[0]!;
  const pick = (k: string) => { setKey(k); try { sessionStorage.setItem(KEY, k); } catch { /* fine */ } };
  const back = () => ctx.go(l.room as View);
  const showMe = () => { try { sessionStorage.setItem(SHOW, l.showMe ?? ''); } catch { /* fine */ } ctx.go(l.room as View); };
  return (
    <div className="scroll"><div className="content howto">
      <button className="btn link small" onClick={back}>Back to {ROOM_NAMES[l.room]}</button>
      <div className="howto-grid">
        <nav className="howto-list" aria-label="Common Things You Can Do">
          {(Object.keys(ROOM_NAMES) as Room[]).map((r) => (
            <div key={r}>
              <p className="howto-room">{ROOM_NAMES[r]}</p>
              <ul>{lessonsFor(r).map((x) => <li key={x.key}><button className="btn link small" aria-current={x.key === l.key ? 'page' : undefined} onClick={() => pick(x.key)}>{x.job}</button></li>)}</ul>
            </div>
          ))}
        </nav>
        <article className="howto-lesson" aria-label={l.job}>
          <p className="howto-kicker">How To, in {ROOM_NAMES[l.room]}</p>
          <h1>{l.job[0]!.toUpperCase() + l.job.slice(1)}</h1>
          <p className="howto-why">{l.why}</p>
          <ol className="howto-steps">{l.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="row howto-actions">
            {l.showMe && <button className="btn write" onClick={showMe}>Show Me in the Room</button>}
            <button className="btn link" onClick={back}>Back to {ROOM_NAMES[l.room]}</button>
          </div>
        </article>
      </div>
    </div></div>
  );
}

/** In the room: if Show Me was asked for, the coach's pen points at the real button, then fades. */
export function ShowMe() {
  const [at, setAt] = useState<{ left: number; top: number; label: string } | null>(null);
  useEffect(() => {
    let label = ''; try { label = sessionStorage.getItem(SHOW) ?? ''; sessionStorage.removeItem(SHOW); } catch { /* fine */ }
    if (!label) return;
    let tries = 0; let timer = 0; let done = 0;
    const find = () => {
      const el = [...document.querySelectorAll<HTMLElement>('button, summary, a')].find((b) => b.offsetParent !== null && (b.textContent ?? '').trim().replace(/\s+\d+$/, '') === label);
      if (!el) { if (++tries < 20) timer = window.setTimeout(find, 150); return; }
      el.scrollIntoView({ block: 'center' });
      el.classList.add('shown-here');
      window.setTimeout(() => { const r = el.getBoundingClientRect(); setAt({ left: r.left, top: r.bottom + 6, label }); }, 250);
      done = window.setTimeout(() => { el.classList.remove('shown-here'); setAt(null); }, 6000);
    };
    find();
    return () => { window.clearTimeout(timer); window.clearTimeout(done); };
  }, []);
  if (!at) return null;
  return <p className="show-me-pen" role="status" style={{ left: Math.max(12, Math.min(at.left, window.innerWidth - 220)), top: at.top }}>Here it is.</p>;
}
