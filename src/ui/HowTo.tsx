import { V } from './vocab';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Ctx, View } from './App';
import { LESSONS, ROOM_NAMES, lessonsFor, inWords, type Room, type Lesson } from './lessons';

// Common Things You Can Do Here: one quiet line in each room that folds open into jobs in a writer's words.
// A job opens the How To view, apart from the room so the room stays uncluttered. Show Me in the Room goes back,
// and the coach's pen points at the real button.

const KEY = 'ns-howto';
const SHOW = 'ns-showme';

/** Open a job in the How To view, from anywhere (Help's Looking for This?, a welcome). */
export function openLesson(key: string) { try { sessionStorage.setItem(KEY, key); } catch { /* fine */ } window.dispatchEvent(new CustomEvent('ns-howto')); }

export function CommonThings({ ctx, room }: { ctx: Ctx; room: Room }) {
  const jobs = lessonsFor(room, V().kind);
  const [again, setAgain] = useState(0);
  const open = (l: Lesson) => { try { sessionStorage.setItem(KEY, l.key); } catch { /* fine */ } ctx.go('howto'); };
  return (
    <>
      <details className="common-things">
        <summary>Common Things You Can Do Here</summary>
        <ul>
          {jobs.map((l) => <li key={l.key}><button className="btn link small" onClick={() => open(l)}>{l.job}</button></li>)}
          <li><button className="btn link small" onClick={() => { forget(room); setAgain((n) => n + 1); }}>Show Me the Welcome Again</button></li>
        </ul>
      </details>
      <Welcome key={again} ctx={ctx} room={room} open={open} />
    </>
  );
}

// A first-visit welcome, once per room: what the room is for and three first things to try. Never takes the
// keyboard, never covers the page, and never comes back on its own. Show Me the Welcome Again brings it back.
const WELCOME: Record<Room, { title: string; line: string; first: string[] }> = {
  write: { title: 'Welcome to The Writing Room', line: 'Your pages, a scene at a time. The Binder on the left holds your chapters and scenes; the tools above the page open beside it, and the page always stays in front.', first: ['new-chapter', 'move-scene', 'hear-it'] },
  home: { title: 'Welcome to Where Was I?', line: 'Where each writing day starts: the one step that comes next, what is waiting for you, and how your story is taking shape.', first: ['pick-up', 'mosaic', 'wall'] },
  brain: { title: 'Welcome to the Story Brain', line: 'Everything your story knows: its people, places, things and storylines, and every decision, in ink when it is decided and in pencil while you think.', first: ['add-character', 'nickname', 'picture'] },
  zoom: { title: 'Welcome to Narrative Zoom', line: 'Your plan, from the whole book down to a single beat. Choose a method, more than one, or none, and the board fills in from your choice.', first: ['braid'] },
};
/** The welcome in the words of the project: a publication's Where Was I? is about its next issue. */
function welcomeFor(room: Room) {
  const k = V().kind;
  if (room === 'home' && k === 'publication') return { title: WELCOME.home.title, line: 'Where each writing day starts: the one piece that comes next, what the next issue still needs before it goes out, and what is running late.', first: ['pick-up', 'next-issue', 'calendar'] };
  if (room === 'home' && k === 'nonfiction') return { title: WELCOME.home.title, line: 'Where each writing day starts: the one step that comes next, what each chapter promises the reader, and what the back of the book still needs.', first: ['pick-up', 'mosaic-book', 'proposal'] };
  if (room === 'write' && k !== 'novel') return { ...WELCOME.write, line: `Your pages, a ${V().scene} at a time. The Binder on the left holds your ${V().chapters} and ${V().scenes}; the tools above the page open beside it, and the page always stays in front.`, first: k === 'publication' ? ['new-chapter', 'article-card', 'fact-check'] : ['new-chapter', 'chapter-card', 'hear-it'] };
  if (room === 'brain' && k === 'publication') return { title: 'Welcome to the Story Brain', line: 'Everything your publication keeps: the people, places and events you write about, your research, and every decision, in ink when it is decided and in pencil while you think.', first: ['add-person', 'style-rule', 'picture'] };
  if (room === 'brain' && k === 'nonfiction') return { ...WELCOME.brain, line: 'Everything your book knows: its people, places, events and research, and every decision, in ink when the record shows it and in pencil while you are still finding out.' };
  return WELCOME[room];
}
const seenKey = (room: Room) => `ns-welcome-${room}`;
function forget(room: Room) { try { localStorage.removeItem(seenKey(room)); } catch { /* fine */ } }
const inFocus = () => !!document.querySelector('[data-focus]');
// Automated tests drive the program with navigator.webdriver set; they see the welcome only when they ask for it.
const automated = () => navigator.webdriver && !(window as unknown as { __nsWelcome?: boolean }).__nsWelcome;
const HOPS = 'ns-hops'; const NO_HOPS = 'ns-hops-off';

function Welcome({ ctx, room, open }: { ctx: Ctx; room: Room; open: (l: Lesson) => void }) {
  const [show, setShow] = useState<'welcome' | 'looking' | null>(null);
  useEffect(() => {
    if (automated()) return;
    let seen = true; try { seen = localStorage.getItem(seenKey(room)) === 'yes'; } catch { /* a browser without storage gets no welcome */ }
    if (!seen && !inFocus() && !ctx.sprinting) { setShow('welcome'); try { localStorage.setItem(seenKey(room), 'yes'); } catch { /* fine */ } return; }
    // Looking for This?: four room changes in a minute without settling reads as searching, so offer a hand once.
    try {
      if (sessionStorage.getItem(NO_HOPS)) return;
      const now = Date.now();
      const hops = [...(JSON.parse(sessionStorage.getItem(HOPS) ?? '[]') as number[]).filter((t) => now - t < 60_000), now];
      sessionStorage.setItem(HOPS, JSON.stringify(hops));
      if (hops.length >= 4 && !inFocus() && !ctx.sprinting) { setShow('looking'); sessionStorage.setItem(HOPS, '[]'); }
    } catch { /* fine */ }
  }, [room]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show) return null;
  const w = welcomeFor(room);
  const fits = lessonsFor(room, V().kind);
  const jobs = (show === 'welcome' ? w.first.map((k) => fits.find((l) => l.key === k)).filter((l): l is Lesson => !!l) : fits).slice(0, 3);
  const close = () => setShow(null);
  return createPortal(
    <aside className="welcome-note" aria-label={show === 'welcome' ? w.title : 'Looking for This?'}>
      {show === 'welcome' ? <><h2>{w.title}</h2><p>{w.line}</p><p className="welcome-try">Three things to try first:</p></>
        : <><h2>Looking for This?</h2><p>If you are hunting for something, these are the jobs people most often look for in {ROOM_NAMES[room]}.</p></>}
      <ul>{jobs.map((l) => <li key={l.key}><button className="btn link small" onClick={() => { close(); open(l); }}>{l.job}</button></li>)}</ul>
      <div className="row welcome-actions">
        {show === 'looking' && <button className="btn link small" onClick={() => { close(); window.dispatchEvent(new CustomEvent('ns-help', { detail: '' })); }}>Search the Guide</button>}
        <span className="grow" />
        {show === 'looking' && <button className="btn link small" onClick={() => { try { sessionStorage.setItem(NO_HOPS, '1'); } catch { /* fine */ } close(); }}>Not Today</button>}
        <button className="btn small" onClick={close}>{show === 'welcome' ? 'Got It' : 'Close'}</button>
      </div>
    </aside>,
    document.body,
  );
}

export function HowToView({ ctx }: { ctx: Ctx }) {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) ?? LESSONS[0]!.key; } catch { return LESSONS[0]!.key; } });
  const l = inWords(LESSONS.find((x) => x.key === key) ?? LESSONS[0]!, V().kind);
  const pick = (k: string) => { setKey(k); try { sessionStorage.setItem(KEY, k); } catch { /* fine */ } };
  const back = () => ctx.go(l.room as View);
  const showMe = () => { try { sessionStorage.setItem(SHOW, l.showMe ?? ''); } catch { /* fine */ } ctx.go(l.room as View); };
  return (
    <div className="scroll"><div className="content howto">
      <button className="btn link small" onClick={back}>Back to {ROOM_NAMES[l.room]}</button>
      <div className="howto-grid">
        <nav className="howto-list" aria-label="Common Things You Can Do">
          {(Object.keys(ROOM_NAMES) as Room[]).filter((r) => lessonsFor(r, V().kind).length > 0 && !(r === 'zoom' && V().kind === 'publication')).map((r) => (
            <div key={r}>
              <p className="howto-room">{ROOM_NAMES[r]}</p>
              <ul>{lessonsFor(r, V().kind).map((x) => <li key={x.key}><button className="btn link small" aria-current={x.key === l.key ? 'page' : undefined} onClick={() => pick(x.key)}>{x.job}</button></li>)}</ul>
            </div>
          ))}
        </nav>
        <article className="howto-lesson" aria-label={l.job}>
          <p className="howto-kicker">How To, in {ROOM_NAMES[l.room]}</p>
          <h1>{l.job}</h1>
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
