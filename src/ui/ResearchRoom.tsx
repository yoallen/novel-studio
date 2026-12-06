import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx, View } from './App';
import { told } from './brainAdd';
import { shrinkData } from './MoodBoard';

// The Research Room: a full-width room with a walled-off browser, the writer's own search engine, ads and
// trackers blocked, clips that keep their attribution, and Trusted Sources. Nothing she signs into is kept.

interface Bridge { open: (u: string, allowed: string[]) => Promise<void>; bounds: (r: DOMRect | null) => Promise<void>; go: (h: string) => Promise<void>; allow: (l: string[]) => Promise<void>; selection: () => Promise<{ text: string; title: string; url: string } | null>; external: (u: string) => Promise<void>; close: () => Promise<void>; onState: (fn: (s: State) => void) => void; onPicture?: (fn: (p: Picture) => void) => void }
interface Picture { data: string; src: string; title: string; url: string; alt: string }
interface State { url: string; title: string; canBack: boolean; canForward: boolean; loading: boolean; blocked: number }
interface Engine { key: string; name: string; url: string; note: string }
interface Prefs { engine: string | null; ownEngine: string; allowed: string[]; engines: Engine[] }
interface Source { id: string; name: string; url: string; why: string }
const bridge = (): Bridge | null => (window as any).storyCanon?.research ?? null;
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ORIGIN = 'ns-research-from';
const VIEW_NAMES: Partial<Record<View, string>> = { write: 'The Writing Room', home: 'Where Was I?', brain: 'Story Brain', zoom: 'Narrative Zoom', grow: 'Grow Your Story' };

/** Go to the Research Room, remembering where she came from so she can go straight back. */
export function goResearch(ctx: Ctx, from: View) { try { sessionStorage.setItem(ORIGIN, from); } catch { /* fine */ } ctx.go('research' as View); }

export function ResearchRoom({ ctx }: { ctx: Ctx }) {
  const b = bridge();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [q, setQ] = useState('');
  const [st, setSt] = useState<State | null>(null);
  const [sources, setSources] = useState<{ all: Source[]; pinned: string[] }>({ all: [], pinned: [] });
  const [records, setRecords] = useState<{ id: string; title: string }[]>([]);
  const [clip, setClip] = useState<{ text: string; title: string; url: string } | null>(null);
  const [tie, setTie] = useState(''); const [note, setNote] = useState('');
  const [why, setWhy] = useState('');
  const [pic, setPic] = useState<Picture | null>(null);
  const [picTie, setPicTie] = useState(''); const [picName, setPicName] = useState('');
  const [err, setErr] = useState('');
  const pane = useRef<HTMLDivElement>(null);
  const from = (() => { try { return (sessionStorage.getItem(ORIGIN) as View) || 'write'; } catch { return 'write' as View; } })();

  useEffect(() => {
    api.get('/api/research/prefs').then(setPrefs).catch((e) => setErr(e.message));
    api.get(`/api/projects/${ctx.projectId}/trusted-sources`).then(setSources).catch(() => {});
    api.get(`/api/projects/${ctx.projectId}/elements`).then((l: any[]) => setRecords(l.filter((e) => ['character', 'location', 'object', 'storyline', 'scene_plan', 'event', 'storyworld', 'clue', 'era', 'culture', 'document'].includes(e.kind)).map((e) => ({ id: e.id, title: e.title })))).catch(() => {});
  }, [ctx.projectId]);
  // The browser sits exactly over the room's page area, and goes away (and forgets everything) when she leaves.
  useEffect(() => {
    if (!b) return;
    b.onState(setSt);
    b.onPicture?.((p) => { setPic(p); setPicName(p.alt || p.title || ''); setPicTie(''); });
    const place = () => { const r = pane.current?.getBoundingClientRect(); if (r) void b.bounds(r); };
    const ro = new ResizeObserver(place); if (pane.current) ro.observe(pane.current);
    window.addEventListener('resize', place);
    place();
    return () => { ro.disconnect(); window.removeEventListener('resize', place); void b.close(); };
  }, [b]);
  useEffect(() => { if (st && b) { const r = pane.current?.getBoundingClientRect(); if (r) void b.bounds(r); } }, [st, b]);

  const act = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); } catch (e) { setErr((e as Error).message); } };
  const go = (raw: string) => act(async () => {
    const t = raw.trim(); if (!t) return;
    const isUrl = /^https?:\/\//i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t);
    const url = isUrl ? (/^https?:\/\//i.test(t) ? t : `https://${t}`) : (await api.get(`/api/research/search-url?q=${encodeURIComponent(t)}`)).url;
    if (b) await b.open(url, prefs?.allowed ?? []); else window.open(url, '_blank', 'noopener');
  });
  const choose = (engine: string) => act(async () => setPrefs(await api.put('/api/research/prefs', { engine })));
  const site = st ? hostOf(st.url) : '';
  const isAllowed = !!site && !!prefs?.allowed.includes(site);
  const toggleAllow = () => act(async () => { if (!prefs || !site) return; const allowed = isAllowed ? prefs.allowed.filter((h) => h !== site) : [...prefs.allowed, site]; const p = await api.put('/api/research/prefs', { allowed }); setPrefs(p); await b?.allow(p.allowed); });
  const takeClip = () => act(async () => { const s = await b?.selection(); if (!s || !s.text.trim()) { setErr('Select the words you want on the page first, then click Clip the Words I Selected.'); return; } setClip(s); });
  const keepClip = () => act(async () => {
    if (!clip) return;
    const r = await api.post(`/api/projects/${ctx.projectId}/clips`, { ...clip, note, tieTo: tie || null });
    told(tie ? `Clipped "${r.title}", tied to ${records.find((x) => x.id === tie)?.title}.` : `Clipped "${r.title}" to Research, in the Story Brain.`);
    setClip(null); setNote(''); setTie('');
  });
  const keepPicture = () => act(async () => {
    if (!pic) return;
    const data = await shrinkData(pic.data);
    const from = pic.title || hostOf(pic.url);
    await api.post(`/api/projects/${ctx.projectId}/mood`, { kind: 'picture', title: (picName.trim() || from).slice(0, 200), url: pic.url, data, elementId: picTie || null });
    told(picTie ? `Added the picture to the Mood Board, tied to ${records.find((x) => x.id === picTie)?.title}.` : 'Added the picture to the Mood Board, in the Story Brain.');
    setPic(null);
  });
  const pinned = sources.all.filter((s) => sources.pinned.includes(s.id));
  const others = sources.all.filter((s) => !sources.pinned.includes(s.id));
  const engineName = prefs?.engine === 'own' ? 'your own search engine' : prefs?.engines.find((e) => e.key === prefs.engine)?.name;

  return (
    <div className="research">
      <div className="research-bar">
        <button className="btn link small" onClick={() => ctx.go(from)}>Back to {VIEW_NAMES[from] ?? 'Where You Were'}</button>
        <h1>The Research Room</h1>
        {b && <span className="row research-nav">
          <button className="btn small" disabled={!st?.canBack} onClick={() => void b.go('back')} aria-label="Back a Page">Back</button>
          <button className="btn small" disabled={!st?.canForward} onClick={() => void b.go('forward')} aria-label="Forward a Page">Forward</button>
          <button className="btn small" disabled={!st} onClick={() => void b.go('reload')}>Reload</button>
        </span>}
        <form className="research-ask" onSubmit={(e) => { e.preventDefault(); void go(q); }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={prefs?.engine ? `Search with ${engineName}, or type an address` : 'Choose your search engine first, or type an address'} aria-label="Search or Address" />
          <button className="btn write" type="submit">Go</button>
        </form>
      </div>
      <p className="research-promise">Nothing you sign into here is kept. When you leave the Research Room, every sign-in and every page you visited is forgotten, and none of it ever touches your books.</p>
      {err && <div className="notice error small" role="alert">{err}</div>}
      <div className="research-body">
        <div className="research-pane" ref={pane}>
          {!b && <div className="research-web-note"><h2>The Research Room Opens Inside the Desktop Program</h2><p>In this preview, Go opens your search in a new tab of your own browser. Trusted Sources work the same here; clipping from a page works in the desktop program.</p></div>}
          {b && !st && <div className="research-web-note"><h2>Search, or Go to a Page</h2><p>Type what you are looking for above, or the address of a page. Your Trusted Sources are on the right, one click away.</p></div>}
        </div>
        <aside className="research-side" aria-label="Research Tools">
          {prefs && !prefs.engine && (
            <section aria-label="Your Search Engine">
              <h2>Your Search Engine</h2>
              <p className="small muted">Your choice, and you can change it any time. Some engines put AI answers at the top of the results; each says so below, so you can decide.</p>
              <ul className="research-engines">{prefs.engines.map((e) => <li key={e.key}><button className="btn link" onClick={() => void choose(e.key)}>{e.name}</button><span className="small muted">{e.note}</span></li>)}</ul>
            </section>
          )}
          {st && (
            <section aria-label="This Page">
              <h2>This Page</h2>
              <p className="small research-page">{st.title || site}<br /><span className="muted">{site}</span></p>
              <p className="small muted">{isAllowed ? 'Ads are allowed on this site.' : st.blocked ? `${st.blocked} ad${st.blocked === 1 ? '' : 's'} and trackers blocked on this page.` : 'Ads and trackers are blocked here.'}</p>
              <button className="btn link small" onClick={() => void toggleAllow()}>{isAllowed ? 'Block Ads on This Site Again' : 'Allow This Site'}</button>
              <button className="btn link small" onClick={() => void b?.external(st.url)}>Open in My Browser</button>
            </section>
          )}
          {b && st && (
            <section aria-label="Clip">
              <h2>Clip</h2>
              {!clip ? <><p className="small muted">Select words on the page, then clip them. The clip keeps the page's title, its address and today's date.</p><button className="btn" onClick={() => void takeClip()}>Clip the Words I Selected</button></> : (
                <div className="research-clip">
                  <blockquote>{clip.text.length > 400 ? `${clip.text.slice(0, 400)}…` : clip.text}</blockquote>
                  <p className="small muted">From {clip.title || hostOf(clip.url)}, {hostOf(clip.url)}.</p>
                  <label className="field"><span>Where Should It Go?</span>
                    <select value={tie} onChange={(e) => setTie(e.target.value)}><option value="">Research, in the Story Brain</option>{records.map((r) => <option key={r.id} value={r.id}>Research, tied to {r.title}</option>)}</select></label>
                  <label className="field"><span>Why I Kept It (Optional)</span><input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></label>
                  <div className="row"><button className="btn write" onClick={() => void keepClip()}>Keep the Clip</button><button className="btn link small" onClick={() => setClip(null)}>Cancel</button></div>
                </div>
              )}
            </section>
          )}
          {b && st && (
            <section aria-label="Picture">
              <h2>Picture</h2>
              {!pic ? <p className="small muted">Right-click a picture on the page to bring it here for the Mood Board. It keeps the page it came from.</p> : (
                <div className="research-clip">
                  <img className="research-pic" src={pic.data} alt={picName || 'The picture you chose'} />
                  <p className="small muted">From {pic.title || hostOf(pic.url)}, {hostOf(pic.url)}.</p>
                  <label className="field"><span>Call It</span><input type="text" value={picName} onChange={(e) => setPicName(e.target.value)} /></label>
                  <label className="field"><span>Show It With</span>
                    <select value={picTie} onChange={(e) => setPicTie(e.target.value)}><option value="">The Mood Board only</option>{records.map((r) => <option key={r.id} value={r.id}>The Mood Board and {r.title}</option>)}</select></label>
                  <div className="row"><button className="btn write" onClick={() => void keepPicture()}>Add to the Mood Board</button><button className="btn link small" onClick={() => setPic(null)}>Cancel</button></div>
                </div>
              )}
            </section>
          )}
          <section aria-label="Trusted Sources">
            <h2>Trusted Sources</h2>
            <p className="small muted">One list for all your books. Pin the ones this book uses, and they come first.</p>
            {pinned.length > 0 && <><p className="research-group">This Book's Sources</p><ul className="research-sources">{pinned.map((s) => <SourceRow key={s.id} s={s} pinned onGo={() => void go(s.url)} onPin={(on) => void act(async () => setSources(await api.put(`/api/projects/${ctx.projectId}/trusted-sources/${s.id}/pin`, { on })))} />)}</ul></>}
            {others.length > 0 && <><p className="research-group">All My Sources</p><ul className="research-sources">{others.map((s) => <SourceRow key={s.id} s={s} pinned={false} onGo={() => void go(s.url)} onPin={(on) => void act(async () => setSources(await api.put(`/api/projects/${ctx.projectId}/trusted-sources/${s.id}/pin`, { on })))} />)}</ul></>}
            {sources.all.length === 0 && <p className="small faint">None yet.</p>}
            {st && !sources.all.some((s) => hostOf(s.url) === site) && (
              <form className="research-trust" onSubmit={(e) => { e.preventDefault(); void act(async () => { setSources(await api.post(`/api/projects/${ctx.projectId}/trusted-sources`, { name: st.title || site, url: st.url, why })); setWhy(''); }); }}>
                <label className="field"><span>Why You Trust It (Optional)</span><input type="text" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Primary records, 1950s logbooks" /></label>
                <button className="btn small" type="submit">Add This Site to Trusted Sources</button>
              </form>
            )}
          </section>
          {prefs?.engine && <button className="btn link small" onClick={() => void act(async () => setPrefs(await api.put('/api/research/prefs', { engine: null })))}>Change My Search Engine</button>}
        </aside>
      </div>
    </div>
  );
}

function SourceRow({ s, pinned, onGo, onPin }: { s: Source; pinned: boolean; onGo: () => void; onPin: (on: boolean) => void }) {
  return (
    <li>
      <button className="btn link" onClick={onGo}>{s.name}</button>
      {s.why && <span className="small muted">{s.why}</span>}
      <button className="btn link small" onClick={() => onPin(!pinned)}>{pinned ? 'Unpin From This Book' : 'Pin to This Book'}</button>
    </li>
  );
}
