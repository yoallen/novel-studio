import { AboutButton } from './About';
import { KINDS, KIND_WORDS, type ProjectKind } from '../kinds';
import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../brand';
import { HAS_AI, HAS_CONVERSATIONS } from '../edition';
import { AboutYou } from './AboutYou';
import { api } from './api';
import { Elsewhere, SyncSettings } from './SyncViews';
import { Help } from './Help';

// All novels. A new novel starts from a title and, if she likes, one sentence. No questionnaire (S1-171).
export function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const [projects, setProjects] = useState<any[] | null>(null);
  // The shelf says Novels while every project on it is a novel, and Projects once it holds anything else.
  const allNovels = (projects ?? []).every((p) => !p.kind || p.kind === 'novel');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ProjectKind>('novel');
  const [sentence, setSentence] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [syncMsg, setSyncMsg] = useState('');
  const [syncNonce, setSyncNonce] = useState(0);
  const [plan, setPlan] = useState<{ archive: unknown; plan: any } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => api.get('/api/library').then(setProjects).catch((e) => setError(e.message));
  // Help is reachable from the very first screen: the button, or F1.
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'F1') { e.preventDefault(); setHelp(true); } if (e.key === 'Escape') setHelp(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const [askAbout, setAskAbout] = useState(false);
  // About you shapes only how the Sounding Board speaks, so Mosaic & Ink never asks.
  useEffect(() => { if (!HAS_AI) return; api.get('/api/author-profile').then((p) => setAskAbout(!p.about?.asked)).catch(() => {}); }, []);
  const [seeds, setSeeds] = useState<any[]>([]);
  const [opening, setOpening] = useState('');
  const [laterSeeds, setLaterSeeds] = useState<{ file: string; title: string }[]>([]);
  const loadSeeds = () => { api.get('/api/seeds/dismissed').then(setLaterSeeds).catch(() => setLaterSeeds([])); return api.get('/api/seeds').then(setSeeds).catch(() => setSeeds([])); };
  // A prepared novel is built from AI planning conversations, so Mosaic & Ink never offers one.
  useEffect(() => { if (HAS_CONVERSATIONS) void loadSeeds(); }, []);
  async function openSeed(file: string) {
    setOpening(file); setError('');
    try { const r = await api.post('/api/seeds/open', { file }); await load(); await loadSeeds(); onOpen(r.projectId); }
    catch (e) { setError((e as Error).message); } finally { setOpening(''); }
  }
  const [stages, setStages] = useState<string[]>([]);
  useEffect(() => { api.get('/api/stages').then(setStages).catch(() => {}); }, []);
  async function setStage(id: string, stage: string) { try { await api.put(`/api/projects/${id}/stage`, { stage }); await load(); } catch (e) { setError((e as Error).message); } }
  const [removed, setRemoved] = useState<{ id: string; title: string; removedAt: string }[]>([]);
  const loadRemoved = () => api.get('/api/library/removed').then(setRemoved).catch(() => setRemoved([]));
  useEffect(() => { void load(); void loadRemoved(); }, []);
  async function removeBook(p: any) {
    if (!window.confirm(`Take "${p.title}" off your shelf? Nothing in it is deleted. It waits under Removed ${allNovels ? 'novels' : 'projects'} at the bottom of this page, and you can put it back any time.`)) return;
    try { await api.del(`/api/projects/${p.id}`); await load(); await loadRemoved(); } catch (e) { setError((e as Error).message); }
  }
  async function restoreBook(id: string) {
    try { await api.post(`/api/projects/${id}/restore`); await load(); await loadRemoved(); } catch (e) { setError((e as Error).message); }
  }

  async function create(e: React.FormEvent, thenView?: string) {
    e.preventDefault();
    if (!title.trim()) { setFormError(`Give the ${KIND_WORDS[kind].project} a working title first. You can change it any time.`); return; }
    setFormError('');
    try {
      // The one sentence becomes the novel's one sentence (Novel setup), not a loose thought.
      const p = await api.post('/api/projects', { title: title.trim(), profile: { kind, ...(sentence.trim() && kind !== 'publication' ? { premise_sentence: sentence.trim() } : {}) }, ...(kind === 'publication' ? { frameworks: [], spine: null } : {}) });
      // A publication's one sentence is its promise, on the masthead.
      if (kind === 'publication' && sentence.trim()) await api.put(`/api/projects/${p.id}/press/masthead`, { value: { promise: sentence.trim() } });
      if (thenView !== 'files') {
        const ch = await api.post(`/api/projects/${p.id}/chapters`, {});
        const sc = await api.post(`/api/chapters/${ch.id}/scenes`, {});
        // Start writing opens that blank page, ready for the first line.
        if (!thenView) await api.put(`/api/projects/${p.id}/writing-state`, { sceneId: sc.id });
      }
      const view = thenView ?? 'write';
      try { sessionStorage.setItem('ns-open-view', view); } catch { /* ignore */ }
      onOpen(p.id);
    } catch (err) { setError((err as Error).message); }
  }

  async function pickArchive(f: File) {
    setError('');
    try {
      const archive = JSON.parse(await f.text());
      const p = await api.post('/api/archive/plan', { archive });
      setPlan({ archive, plan: p });
    } catch (err) { setError(err instanceof SyntaxError ? `That file is not a ${BRAND.name} archive.` : (err as Error).message); }
  }

  async function doImport(asCopy: boolean) {
    if (!plan) return;
    try {
      const r = await api.post('/api/archive/import', { archive: plan.archive, asCopy });
      setPlan(null); await load();
      if (r.imported) onOpen(r.projectId);
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <div className="scroll library">
      {help && <div className="overlay help-overlay" role="dialog" aria-modal="true" aria-label="Help"><div className="help-sheet"><Help anchor={null} onClose={() => setHelp(false)} /></div></div>}
      <button className="btn small library-help" onClick={() => setHelp(true)} title="The whole guide (F1)">Help</button>
      <div className="content titlepage">
      <header className="title-page">
        <h1>{BRAND.name}</h1>
        {BRAND.tagline && <p className="sub">{BRAND.tagline}</p>}
        <p className="motto" aria-hidden="true">&#10086;</p>
        <p className="motto">{BRAND.motto}</p>{BRAND.company && <p className="small muted">{BRAND.company}</p>}
      </header>
      {askAbout && <AboutYou first onDone={() => setAskAbout(false)} />}
      {seeds.map((sd) => (
        <section key={sd.file} className="section seed" aria-label={`${sd.title}, ready to bring in`}>
          <h2>{sd.title} is ready</h2>
          <p>Built from your planning documents and conversations. {Number(sd.counts.records).toLocaleString()} records, {Number(sd.counts.statements).toLocaleString()} facts, {Number(sd.counts.turns).toLocaleString()} conversation turns and {Number(sd.counts.passages).toLocaleString()} source passages.</p>
          <p className="small"><strong>Already brought it in on another computer?</strong> Don't bring it in here. Turn on <button className="btn link small" style={{ padding: 0, minHeight: 0, verticalAlign: 'baseline' }} type="button" onClick={() => document.getElementById('other-computers')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Your Other Computers</button> below with the same shared folder, and the book comes over from there, as the same book.</p>
          <p className="small muted">Every fact keeps the status it has in your planning (decided, still developing, open, an example, or a suggestion you never accepted) and shows where it came from. Nothing was decided for you.</p>
          <div className="row">
            <button className="btn write" disabled={!!opening} onClick={() => void openSeed(sd.file)}>{opening === sd.file ? 'Bringing It In…' : `Bring In ${sd.title}`}</button>
            <button className="btn link" onClick={() => void api.post('/api/seeds/dismiss', { file: sd.file }).then(loadSeeds)}>Not Now</button>
          </div>
        </section>
      ))}
      {laterSeeds.length > 0 && (
        <p className="small muted">You said "Not now" to {laterSeeds.map((x, i) => <span key={x.file}>{i ? ', ' : ''}<button className="btn link small" onClick={() => void api.post('/api/seeds/undismiss', { file: x.file }).then(loadSeeds)}>{x.title}</button></span>)}. Click a title to offer it again.</p>
      )}
      <h2>{allNovels ? 'Your Novels' : 'Your Projects'}</h2>
      {error && <div className="notice error" role="alert">{error}</div>}
      {projects && projects.length > 0 && (
        <ul className="shelf" aria-label={allNovels ? 'Your Novels' : 'Your Projects'}>
          {projects.map((p) => (
            <li key={p.id} className="book">
              <button className="book-title" onClick={() => onOpen(p.id)}>{p.title}</button>
              <div className="row small" style={{ gap: '0.4rem 0.75rem' }}>
                {p.kind && p.kind !== 'novel' && <span className="chip book-kind">{p.kind === 'publication' ? 'Publication' : 'Nonfiction Book'}</span>}
                {p.kind !== 'publication' && <select aria-label={`Stage of ${p.title}`} value={p.stage ?? ''} onChange={(e) => void setStage(p.id, e.target.value)} style={{ width: 'auto' }}>
                  <option value="" disabled>Choose a Stage</option>
                  {[...new Set([...(p.stage ? [p.stage] : []), ...stages])].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>}
                {p.kind !== 'publication' && p.draft.name !== p.stage && <span className="muted">{p.draft.name}</span>}
                <span className="muted">{Number(p.words).toLocaleString()} words{p.targetWords && p.kind !== 'publication' ? ` of ${Number(p.targetWords).toLocaleString()}` : ''}</span>
                {p.genres.length > 0 && <span className="faint">{p.genres.join(', ')}</span>}
              </div>
              <p className="small" style={{ margin: '0.35rem 0 0' }}><span className="faint">Next:</span> {p.next}</p>
              <button className="btn link remove-book" aria-label={`Remove ${p.title} from the shelf`} onClick={() => void removeBook(p)}>Remove From Shelf</button>
            </li>
          ))}
        </ul>
      )}
      <Elsewhere key={syncNonce} onOpen={onOpen} />
      {projects && projects.length === 0 && <p className="muted">Nothing here yet. Start a project below, or bring one in from an archive.</p>}

      <div id="other-computers">
        {syncMsg && <div className="notice" role="status">{syncMsg}</div>}
        <SyncSettings projectId={null} onMsg={setSyncMsg} onError={setError} onChanged={() => { setSyncNonce((n) => n + 1); void loadSeeds(); void load(); }} />
      </div>

      <form onSubmit={create} className="section">
        <h2>Start a Project</h2>
        {formError && <div className="notice error" role="alert">{formError}</div>}
        <fieldset className="kind-pick">
          <legend>What Are You Writing?</legend>
          {KINDS.map((k) => (
            <label key={k.key} className="kind-choice"><input type="radio" name="kind" value={k.key} checked={kind === k.key} onChange={() => setKind(k.key)} />
              <span><strong>{k.name}</strong><span className="small muted">{k.what}</span></span></label>
          ))}
        </fieldset>
        <label className="field"><span>Working Title</span><input type="text" value={title} onChange={(e) => { setTitle(e.target.value); setFormError(''); }} /></label>
        <label className="field"><span>{kind === 'publication' ? 'What It Is About, in One Sentence (Optional)' : 'One Sentence About It, If You Have One (Optional)'}</span><textarea value={sentence} onChange={(e) => setSentence(e.target.value)} rows={2} aria-describedby="one-sentence-hint" /><small id="one-sentence-hint" className="faint">{kind === 'publication' ? 'It becomes the publication\'s promise, in Publication Setup. You can change it any time.' : `It becomes the ${KIND_WORDS[kind].project}'s one sentence. You can change it any time in its setup.`}</small></label>
        <div className="row">
          <button className="btn write" type="submit">Start Writing</button>
          <button className="btn" type="button" onClick={(e) => void create(e, 'setup')}>Set It Up First</button>
          {kind !== 'publication' && <button className="btn link" type="button" onClick={(e) => void create(e, 'files')}>Start From a Manuscript or Story Bible</button>}
        </div>
      </form>

      <Practice onOpen={onOpen} reload={load} />

      <div className="section">
        <h2>Bring In an Archive</h2>
        <p className="muted small">Opens a {BRAND.name} archive file. You will see exactly what it contains before anything is added, and nothing already in your library is overwritten.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" onChange={(e) => e.target.files?.[0] && void pickArchive(e.target.files[0])} />
      </div>

      {removed.length > 0 && (
        <section className="section" aria-label={allNovels ? 'Removed Novels' : 'Removed Projects'}>
          <h2>{allNovels ? 'Removed Novels' : 'Removed Projects'}</h2>
          <p className="muted small">Taken off the shelf, with everything in them kept. Put one back and it returns exactly as it was.</p>
          <ul className="removed-books">
            {removed.map((r) => (
              <li key={r.id} className="row small">
                <span>{r.title}</span>
                <span className="faint">removed {new Date(r.removedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                <button className="btn link small" aria-label={`Put ${r.title} back on the shelf`} onClick={() => void restoreBook(r.id)}>Put Back on the Shelf</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="library-version small"><AboutButton label={`${BRAND.name} ${__APP_VERSION__}`} className="btn link small muted" /></p>

      {plan && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="imp-h">
          <div className="dialog">
            <h2 id="imp-h">Import "{plan.plan.title}"?</h2>
            {plan.plan.problems.length > 0 && <div className="notice error"><strong>This archive cannot be imported safely.</strong><ul>{plan.plan.problems.map((p: string) => <li key={p}>{p}</li>)}</ul></div>}
            {plan.plan.warnings.map((w: string) => <div key={w} className="notice">{w}</div>)}
            <p className="small muted">Contents: {Object.entries(plan.plan.counts).filter(([, n]) => (n as number) > 0).map(([t, n]) => `${n} ${t.replace(/_/g, ' ')}`).join(', ')}</p>
            <div className="row">
              {plan.plan.ok && plan.plan.mode === 'restore' && <button className="btn write" onClick={() => void doImport(false)}>Import</button>}
              {plan.plan.ok && plan.plan.mode !== 'restore' && <button className="btn write" onClick={() => void doImport(true)}>Import as a Separate Copy</button>}
              <button className="btn" onClick={() => setPlan(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div></div>
  );
}

/** The Practice Book: the guide's example novel, The Keeper of Gull Point, as a real book to try anything in. */
function Practice({ onOpen, reload }: { onOpen: (id: string) => void; reload: () => unknown }) {
  const [have, setHave] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  useEffect(() => { api.get('/api/practice').then((r: { projectId: string | null }) => setHave(r.projectId)).catch(() => {}); }, []);
  const go = async (fresh: boolean) => { setBusy(true); try { const r = await api.post('/api/practice', { fresh }); await reload(); onOpen(r.projectId); } finally { setBusy(false); setSure(false); } };
  return (
    <section className="section practice" aria-label="The Practice Book">
      <h2>The Practice Book</h2>
      <p className="muted small">The Keeper of Gull Point, the guide's example novel, as a real book: a keeper, her drowned brother's boat come home, three storylines and a few pages already written. Try anything in it (move scenes, put things in ink and pencil, see the Braid, design the book) without touching your own novels.</p>
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => void go(false)}>{have ? 'Open the Practice Book' : 'Make the Practice Book'}</button>
        {have && !sure && <button className="btn link" disabled={busy} onClick={() => setSure(true)}>Start It Over</button>}
        {have && sure && <><span className="small">Move this copy to Removed Novels and start a fresh one?</span><button className="btn link" disabled={busy} onClick={() => void go(true)}>Yes, Start Over</button><button className="btn link" onClick={() => setSure(false)}>Keep It</button></>}
      </div>
    </section>
  );
}
