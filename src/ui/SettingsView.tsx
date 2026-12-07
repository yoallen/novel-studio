// Settings: everything that belongs to the open book (its words, goals, statuses, the Sounding Board, appearance,
// sharing and backups), page by page. Developer Guide: "Settings and Setup".
import { CafeSettingsPage } from './CafeSettings';
import { V } from './vocab';
import { clockTime } from './clock';
import { Pages } from './Pages';
import { VersionSettingsSection } from './VersionSettings';
import { BRAND } from '../brand';
import { HAS_AI, SOUNDING_BOARD_SWITCH, EDITION_ID } from '../edition';

const MOSAIC = EDITION_ID === 'mosaic';
import { useEffect, useState } from 'react';
import { api } from './api';
import { SyncSettings } from './SyncViews';
import { DoorSetting } from './Door';
import { BINDINGS, readBinding, setBinding, type BindingKey } from './bindings';
import type { Ctx } from './App';
import { AboutYou } from './AboutYou';
import { DEFAULT_STATUS_LABELS, LOOSE_ENDS } from '../core/labels';

const GUIDANCE: [string, string][] = [['quiet', 'Quiet: note concerns, never interrupt'], ['advisory', 'Advisory: small notices you can ignore'], ['deep', 'Deep: full detail on everything it notices']];
const MODELS: [string, string, string][] = [
  ['claude-opus-5-5', 'Opus', 'The most careful reader and thinker. Slower, and costs the most per question.'],
  ['claude-sonnet-5-5', 'Sonnet', 'Thoughtful and quicker. A good everyday choice at a middle cost.'],
  ['claude-haiku-5-5', 'Haiku', 'The fastest and least costly. Good for quick checks and short questions.'],
  ['claude-fable-5-1', 'Fable', 'Another Claude model your key may reach. Check its price with Anthropic before you choose it.'],
];

// Everything here belongs to this novel and can be changed at any time (R-A-109).
export function SettingsView({ ctx }: { ctx: Ctx }) {
  const [s, setS] = useState<any>(() => JSON.parse(JSON.stringify(ctx.settings)));
  const [title, setTitle] = useState(ctx.project.title);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [syncMsg, setSyncMsg] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  // Things kept for her across all novels, saved with the same button.
  const [books, setBooks] = useState<any[] | null>(null);
  const [stages, setStages] = useState<string | null>(null);
  const [about, setAbout] = useState<any>(null);
  const [orig, setOrig] = useState<{ books: string; stages: string; about: string }>({ books: '', stages: '', about: '' });
  useEffect(() => {
    Promise.all([api.get('/api/shelf'), api.get('/api/stages'), api.get('/api/author-profile')]).then(([b, st, a]) => {
      setBooks(b); setStages((st as string[]).join('\n')); setAbout(a.about ?? {});
      setOrig({ books: JSON.stringify(b), stages: (st as string[]).join('\n'), about: JSON.stringify(a.about ?? {}) });
    }).catch((e) => setError(e.message));
  }, []);
  const callName: string = (about?.name ?? '').trim() || String(s.authorName ?? '').trim().split(/\s+/)[0] || '';
  // The "on you now" marker, shown with her name in it; stored with {author} so it follows her name.
  const fillName = (label: string) => callName ? label.replace(/\{author\}/g, callName) : label.replace(/\{author\},\s*/g, '').replace(/\{author\}/g, '');
  const unfillName = (text: string) => callName && text.includes(callName) ? text.split(callName).join('{author}') : text;
  const [base, setBase] = useState(() => JSON.stringify(ctx.settings) + ctx.project.title);
  const dirty = JSON.stringify(s) + title !== base
    || (books != null && JSON.stringify(books) !== orig.books) || (stages != null && stages !== orig.stages) || (about != null && JSON.stringify(about) !== orig.about);
  const [binding, setBindingState] = useState<BindingKey>(readBinding);
  const [theme, setTheme] = useState<string>(() => { try { return localStorage.getItem('novel-studio-theme') ?? 'system'; } catch { return 'system'; } });

  async function save() {
    setMsg(''); setError(''); setSaved('');
    try {
      if (books != null && JSON.stringify(books) !== orig.books) { const b = await api.put('/api/shelf', { books: books.filter((x) => x.title.trim()) }); setBooks(b); setOrig((o) => ({ ...o, books: JSON.stringify(b) })); }
      if (stages != null && stages !== orig.stages) { await api.patch('/api/author-profile', { stages: stages.split('\n').map((x) => x.trim()).filter(Boolean) }); setOrig((o) => ({ ...o, stages })); }
      if (about != null && JSON.stringify(about) !== orig.about) { await api.patch('/api/author-profile', { about: { ...about, asked: true } }); setOrig((o) => ({ ...o, about: JSON.stringify(about) })); }
      if (title.trim() && title !== ctx.project.title) await api.patch(`/api/projects/${ctx.projectId}`, { title });
      const { sceneLadder, authorName, byline, guidanceWhileDrafting, guidanceWhilePlanning, goal, push, nextPush, targetWords, wordsPerPage, statusLabels, ownedLabel, reservedMarkers, nextWritingAction, coach, foundWhen, versions, editorsDesk } = s;
      await api.patch(`/api/projects/${ctx.projectId}/settings`, { foundWhen, sceneLadder, authorName, byline, guidanceWhileDrafting, guidanceWhilePlanning, goal, push: push && push.start && push.end ? { ...push, words: push.words ? Number(push.words) : null } : null, nextPush: nextPush && nextPush.start && nextPush.end ? { ...nextPush, words: nextPush.words ? Number(nextPush.words) : null } : null, targetWords: targetWords ? Number(targetWords) : null, wordsPerPage, statusLabels, ownedLabel, reservedMarkers, nextWritingAction, coach: coach !== false, versions, editorsDesk });
      await ctx.refreshProject();
      setBase(JSON.stringify(s) + title);
      setSaved(`Saved at ${clockTime(new Date())}.`);
    } catch (e) { setError((e as Error).message); }
  }
  function setTheme2(t: string) {
    setTheme(t);
    try { if (t === 'system') localStorage.removeItem('novel-studio-theme'); else localStorage.setItem('novel-studio-theme', t); } catch { /* ignore */ }
    if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  }
  const ladder: any[] = s.sceneLadder;
  const setLadder = (l: any[]) => setS({ ...s, sceneLadder: l });
  const keyFor = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'step';

  async function downloadArchive() {
    try {
      const a = await api.get(`/api/projects/${ctx.projectId}/archive`);
      const blob = new Blob([JSON.stringify(a, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = `${ctx.project.title.replace(/[^\w\- ]+/g, '').trim() || 'novel'} archive ${new Date().toISOString().slice(0, 10)}.json`;
      link.click(); URL.revokeObjectURL(url);
    } catch (e) { setError((e as Error).message); }
  }
  async function snapshot() { try { const r = await api.post('/api/backups/snapshot'); setBackupMsg(`Backup made and checked (${Math.round(r.bytes / 1024).toLocaleString()} KB).`); } catch (e) { setError((e as Error).message); } }
  const SECTIONS: [string, string][] = [['set-novel', `This ${V().Project}`], ['set-goals', HAS_AI ? 'Guidance and Goals' : 'Goals'], ['set-push', 'Writing Push'], ['set-steps', `${V().Scene} Status Steps`], ['set-found', 'New on Your Pages'], ...(MOSAIC ? [['set-tag', "I've Got It"]] as [string, string][] : []), ['set-words', 'Words for Decisions'], ['set-desk', "The Editor's Desk"], ...(HAS_AI ? [['set-collab', 'The Sounding Board'], ['set-about', 'About You']] as [string, string][] : SOUNDING_BOARD_SWITCH ? [['set-collab', 'The Sounding Board']] as [string, string][] : []), ['set-all', V().kind === 'novel' ? 'For All My Novels' : 'For All My Projects'], ['set-look', 'Appearance'], ['set-sync', 'Your Other Computers'], ['set-backups', 'Backups'], ['set-cafe', 'The Café']];
  const GOAL_HELP: Record<string, string> = {
    none: 'No daily number. Where was I? still shows what you wrote.',
    words: 'A number of words each day. Where was I? tracks it every day you write.',
    scenes: `A number of ${V().scenes} each week. It is kept as your goal; Where was I? counts words for now.`,
    time: 'Minutes of writing each day. It is kept as your goal; Where was I? counts words for now.',
    milestones: 'No daily number. Write the milestones you are working toward, such as Act One drafted by March. They are yours to tick off.',
  };

  return (
    <div className="scroll"><div className="content">
      <h1>Settings for This {V().Project}</h1>
      <div className="notice" style={{ borderLeftColor: 'var(--struct)' }}>
        <strong>{V().Project} Setup</strong>: {V().kind === 'publication' ? 'what kind of publication it is, how often it comes out, who it is for, its masthead and its departments.' : V().kind === 'nonfiction' ? 'what kind of book it is, who it is for and what they take away, how it is told, and your toolkit.' : 'genres, story types, how the story is told, and your storytelling toolkit.'} <button className="btn link small" onClick={() => ctx.go('setup')}>Open {V().Project} Setup</button>
      </div>
      <p className="small muted settings-model">Changes on this page are kept when you press <strong>Save Settings</strong> at the bottom of the window. A few things take effect the moment you change them; those sections say so.</p>
      {msg && <div className="notice" role="status">{msg}</div>}
      {error && <div className="notice error" role="alert">{error}</div>}

      <Pages storeKey={`settings:${ctx.projectId}`} label="Settings" pages={[
        { title: `This ${V().Project}`, content: (<>
      <section className="cols settings-section" id="set-novel" aria-label={`This ${V().Project}`}>
        <label className="field"><span>Title</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field"><span>Your Name</span><input type="text" value={s.authorName} onChange={(e) => setS({ ...s, authorName: e.target.value })} /><small className="muted">{!HAS_AI ? `${BRAND.name} calls you by the first word of your name.` : (about?.name ?? '').trim() ? `${BRAND.name} calls you ${callName}, the name in About You (page 5).` : `${BRAND.name} calls you by your first name here, unless you give it another in About You (page 5).`}</small></label>
        <label className="field"><span>{V().kind === 'publication' ? 'Byline on This Publication (Your Pen Name, If It Has One)' : 'Author Name on This Book (Your Pen Name, If It Has One)'}</span><input type="text" value={s.byline ?? ''} placeholder={s.authorName || 'Your name'} onChange={(e) => setS({ ...s, byline: e.target.value })} /><small className="muted">Printed on the title page when you export. Leave it empty to use your name.</small></label>
        {V().kind !== 'publication' && <label className="field"><span>Target Length in Words (Optional)</span><input type="number" value={s.targetWords ?? ''} onChange={(e) => setS({ ...s, targetWords: e.target.value ? Number(e.target.value) : null })} /></label>}
        <label className="field"><span>Words Per Page for Page Estimates</span><input type="text" value={(s.wordsPerPage as number[]).join(', ')} onChange={(e) => setS({ ...s, wordsPerPage: e.target.value.split(',').map((x) => Number(x.trim())).filter((n) => n > 0) })} /></label>
      </section>

      <section className="section settings-section">
        <h2>Your Next Writing Action</h2>
        <p className="muted small">Leave empty and the program suggests one from where you left off.</p>
        <input type="text" value={s.nextWritingAction} onChange={(e) => setS({ ...s, nextWritingAction: e.target.value })} placeholder={V().kind === 'publication' ? 'For example: Draft the lead piece for the next issue' : V().kind === 'nonfiction' ? 'For example: Draft the opening section of Chapter 1' : 'For example: Draft the opening scene'} />
      </section>

      <VersionSettingsSection value={s.versions} onChange={(versions) => setS({ ...s, versions })} title={title} />

        </>) },
        { title: 'Goals and Focused Efforts', content: (<>
      <section className="section settings-section" id="set-goals" aria-label={HAS_AI ? 'Guidance and Goals' : 'Goals'}>
        <h2>{HAS_AI ? 'Guidance and Goals' : 'Goals'}</h2>
        {HAS_AI && <p className="small muted">How much the Sounding Board speaks up about concerns, while you draft and while you plan.</p>}
        <div className="cols">
          {HAS_AI && <><label className="field"><span>Guidance While Drafting</span>
            <select value={s.guidanceWhileDrafting} onChange={(e) => setS({ ...s, guidanceWhileDrafting: e.target.value })}>
              {GUIDANCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></label>
          <label className="field"><span>Guidance While Planning</span>
            <select value={s.guidanceWhilePlanning} onChange={(e) => setS({ ...s, guidanceWhilePlanning: e.target.value })}>
              {GUIDANCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></label></>}
          <label className="field"><span>Everyday Goal</span>
            <select value={s.goal.type} onChange={(e) => setS({ ...s, goal: { ...s.goal, type: e.target.value } })}>
              <option value="none">No Goals</option><option value="words">Words Per Day</option><option value="scenes">{V().Scenes} Per Week</option><option value="time">Minutes Per Day</option><option value="milestones">Milestones</option>
            </select><small className="muted">{GOAL_HELP[s.goal.type] ?? ''}</small></label>
          {s.goal.type !== 'none' && s.goal.type !== 'milestones' && <label className="field"><span>Goal Amount</span><input type="number" value={s.goal.target ?? ''} onChange={(e) => setS({ ...s, goal: { ...s.goal, target: e.target.value ? Number(e.target.value) : null } })} /></label>}
          {s.goal.type === 'milestones' && <label className="field"><span>My Milestones</span><textarea rows={3} value={s.goal.note ?? ''} onChange={(e) => setS({ ...s, goal: { ...s.goal, note: e.target.value } })} placeholder="One per line" /></label>}
        </div>
      </section>

      <section className="section settings-section" id="set-push" aria-labelledby="push-h">
        <h2 id="push-h">A Writing Push</h2>
        <p className="muted small">A stretch of days with a word goal: thirty days of focus, a month like November and 50,000 words, or any dates you choose. Where was I? shows how you are tracking, from two weeks before it starts.</p>
        <PushSettings ctx={ctx} s={s} setS={setS} onAction={(next) => {
          // A pause or an early end is saved at once; keep everything else she has typed and not saved.
          const keep = (o: any) => ({ ...o, push: next.push, pastPushes: next.pastPushes, nextPush: next.nextPush });
          setS(keep(s));
          setBase((b0) => { try { const t = b0.slice(0, b0.length - title.length); return JSON.stringify(keep(JSON.parse(t))) + title; } catch { return b0; } });
          void ctx.refreshProject();
        }} />
        <label className="small coach-check"><input type="checkbox" checked={s.coach !== false} onChange={(e) => setS({ ...s, coach: e.target.checked })} /><span><b>Coach me through the push.</b> On Where was I?, a note for each day of the push, the milestones as you reach them, and plain help when you are behind or stuck.</span></label>
        <OwnCoachNotes ctx={ctx} />
      </section>

      <DoorSetting ctx={ctx} onError={setError} />

        </>) },
        { title: 'Writing', content: (<>
      <section className="section settings-section" id="set-steps">
        <h2>{V().Scene} Status Steps</h2>
        <p className="muted small">Rename, add, reorder or remove steps. Tick "Counts as drafted" for steps where the {V().scene} has prose. In the binder, a {V().scene} before the first drafted step shows an empty circle, the first drafted step (Drafting) a half-filled one, and every step after it a full circle.</p>
        <ul className="list">
          {ladder.map((st, i) => (
            <li key={st.key + i} className="row">
              <input type="text" value={st.label} onChange={(e) => setLadder(ladder.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} style={{ maxWidth: 280 }} aria-label={`Step ${i + 1} name`} />
              <label className="row small"><input type="checkbox" checked={!!st.drafted} onChange={(e) => setLadder(ladder.map((x, j) => (j === i ? { ...x, drafted: e.target.checked } : x)))} />Counts as Drafted</label>
              <button className="btn small" disabled={i === 0} onClick={() => { const l = [...ladder]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setLadder(l); }} aria-label="Move Up">↑</button>
              <button className="btn small" disabled={i === ladder.length - 1} onClick={() => { const l = [...ladder]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; setLadder(l); }} aria-label="Move Down">↓</button>
              <button className="btn small" disabled={ladder.length < 2} onClick={() => setLadder(ladder.filter((_, j) => j !== i))}>Remove</button>
            </li>
          ))}
        </ul>
        <button className="btn small" onClick={() => { let label = 'New Step', key = keyFor(label), n = 2; while (ladder.some((x) => x.key === key)) key = `${keyFor(label)}_${n++}`; setLadder([...ladder, { key, label, drafted: true }]); }}>Add a Step</button>
      </section>

      <section className="section settings-section" id="set-found" aria-label="New on Your Pages">
        <h2>New on Your Pages</h2>
        <p>When do you want to see what {BRAND.name} found on your pages?</p>
        <div className="found-when" role="radiogroup" aria-label="When to Show What Was Found">
          {([['scene', `At the End of Each ${V().Scene}`], ['chapter', `At the End of Each ${V().Chapter}`], ['session', 'At the end of each writing session'], ['look', 'Only when I look, on Where was I?']] as const).map(([k, l]) => (
            <label key={k} className="row"><input type="radio" name="found-when" checked={(s.foundWhen ?? 'session') === k} onChange={() => setS({ ...s, foundWhen: k })} />{l}</label>
          ))}
        </div>
        <p className="small muted">Whatever you choose, the list also waits on Where was I?, on page 2, {LOOSE_ENDS}, until you go through it.</p>
      </section>

      {MOSAIC && (
        <section className="section settings-section" id="set-tag" aria-label="I've Got It">
          <h2>I've Got It</h2>
          <p>Tag any scene or record as yours to handle yourself. Tagged work gathers in your Story Brain under <strong>I've Got It</strong>, so you always see what is waiting on you.{HAS_AI ? ' The Sounding Board can talk about tagged work with you, and leaves the writing to you.' : ''}</p>
          <p>A tag moves through three stages as you work:</p>
          <dl className="tag-stages">
            <dt>I've Got It</dt><dd>Waiting on you.</dd>
            <dt>On Hold</dt><dd>Set aside for now.</dd>
            <dt>It's Handled</dt><dd>Done. It leaves the list, and the record remembers.</dd>
          </dl>
        </section>
      )}

      <section className="section settings-section" id="set-words">
        <h2>Words for Decisions</h2>
        <p className="muted small">The words shown everywhere for how settled {MOSAIC ? 'an idea' : 'something'} is. Change any of them to your own.</p>
        <div className="cols">
          {(Object.keys(DEFAULT_STATUS_LABELS) as (keyof typeof DEFAULT_STATUS_LABELS)[]).map((k) => (
            <label key={k} className="field"><span>Shown Instead of "{DEFAULT_STATUS_LABELS[k]}"</span>
              <input type="text" value={s.statusLabels[k] ?? DEFAULT_STATUS_LABELS[k]} onChange={(e) => setS({ ...s, statusLabels: { ...s.statusLabels, [k]: e.target.value } })} /></label>
          ))}
          {!MOSAIC && (
          <label className="field"><span>The Marker for What Is Yours to Write or Decide</span><input type="text" value={fillName(s.ownedLabel)} onChange={(e) => setS({ ...s, ownedLabel: unfillName(e.target.value) })} /><small className="muted">{callName ? `Your name, ${callName}, comes from ${(about?.name ?? '').trim() ? 'About You' : 'Your name above'} and follows it if it changes.` : 'Add your name in About You and it appears here.'}</small></label>
          )}
        </div>
        {!MOSAIC && (
        <label className="field"><span>Other Markers for Work You Keep (One Per Line)</span><small className="muted" style={{ display: 'block', marginBottom: '0.3rem' }}>Different kinds of work you keep for yourself, such as Mine to build or Mine to choreograph. Marking a record or scene with one shows at a glance what kind of work waits for you there.</small>
          <textarea rows={4} value={(s.reservedMarkers as string[]).join('\n')} onChange={(e) => setS({ ...s, reservedMarkers: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} /></label>
        )}
      </section>

      <section className="section settings-section" id="set-desk" aria-label="The Editor's Desk">
        <h2>The Editor's Desk</h2>
        <p className="muted">For revising: the place to edit, tighten and find what doesn't add up yet. Open it whenever you're ready to edit, in any draft. Until you turn it on, it stays out of your way.</p>
        <label className="check desk-switch"><input type="checkbox" checked={!!s.editorsDesk?.open} onChange={(e) => setS({ ...s, editorsDesk: { ...s.editorsDesk, open: e.target.checked } })} /> <strong>Open The Editor's Desk</strong></label>
        {s.editorsDesk?.open && (
          <div className="desk-choices">
            {V().kind !== 'publication' && <label className="check"><input type="checkbox" checked={s.editorsDesk.plotHoles !== false} onChange={(e) => setS({ ...s, editorsDesk: { ...s.editorsDesk, plotHoles: e.target.checked } })} /> <span><strong>Plot Holes</strong>: <span className="muted">every place your story may not add up yet</span></span></label>}
            <label className="check"><input type="checkbox" checked={s.editorsDesk.selfEdit !== false} onChange={(e) => setS({ ...s, editorsDesk: { ...s.editorsDesk, selfEdit: e.target.checked } })} /> <span><strong>Self-Editing</strong>: <span className="muted">your own words counted: adverbs, watch words, weak verbs, repeats, long sentences</span></span></label>
            <label className="check"><input type="checkbox" checked={s.editorsDesk.betaReaders !== false} onChange={(e) => setS({ ...s, editorsDesk: { ...s.editorsDesk, betaReaders: e.target.checked } })} /> <span><strong>Beta Readers</strong>: <span className="muted">your readers' comments, each on the {V().scene} it is about</span></span></label>
            {V().kind !== 'publication' && <label className="check"><input type="checkbox" checked={s.editorsDesk.onHome !== false} onChange={(e) => setS({ ...s, editorsDesk: { ...s.editorsDesk, onHome: e.target.checked } })} /> <span><strong>Show Plot Holes on Where Was I?</strong>: <span className="muted">a count, with a link to the Desk</span></span></label>}
          </div>
        )}
      </section>

        </>) },
        ...(HAS_AI ? [{ title: 'The Sounding Board', content: (<>
      <AiSettings ctx={ctx} />
        </>) },
        { title: 'About You', content: (<>
      <div id="set-about" className="settings-section">{about && <AboutYou value={about} onChange={setAbout} />}</div>

        </>) }] : SOUNDING_BOARD_SWITCH ? [{ title: 'The Sounding Board', content: <SoundingBoardOff /> }] : []),
        { title: V().kind === 'novel' ? 'All My Novels' : 'All My Projects', content: (<>
      <AuthorLevel ctx={ctx} books={books} setBooks={setBooks} stages={stages} setStages={setStages} />

        </>) },
        { title: 'Appearance', content: (<>
      <section className="section settings-section" id="set-look">
        <h2>Appearance <span className="saves-now">Takes effect right away</span></h2>
        <h3 className="look-h" id="look-pages">Light or Dark</h3>
        <div className="row" role="radiogroup" aria-labelledby="look-pages">
          {[['system', 'Match Windows'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => <label key={k} className="row small"><input type="radio" name="theme" checked={theme === k} onChange={() => setTheme2(k!)} />{l}</label>)}
        </div>
        <h3 className="look-h" id="look-binding">Binding</h3>
        <p className="small muted">The color of the book cloth around your page. The page, the ink and every status color stay as they are.</p>
        <div className="bindings" role="radiogroup" aria-labelledby="look-binding">
          {BINDINGS.map((b) => (
            <button key={b.key} type="button" role="radio" aria-checked={binding === b.key} className="binding" onClick={() => { setBinding(b.key); setBindingState(b.key); }}>
              <span className="binding-swatch" style={{ background: b.cloth }} aria-hidden="true"><span /></span>
              <span className="binding-name">{b.name}</span>
              <span className="binding-line small muted">{b.line}</span>
            </button>
          ))}
        </div>
      </section>

        </>) },
        { title: 'Other Computers and Backups', content: (<>
      <div id="set-sync" className="settings-section">
        <SyncSettings projectId={ctx.projectId} onMsg={setSyncMsg} onError={setError} />
        {syncMsg && <div className="notice" role="status">{syncMsg}</div>}
      </div>

      <section className="section settings-section" id="set-backups">
        <h2>Backups <span className="saves-now">Takes effect right away</span></h2>
        <p className="muted small">Backups are also made automatically while you work. An archive is one file with this whole {V().project} and its history, which you can keep anywhere and bring back in from the Library.</p>
        <BackupPlace onMsg={setBackupMsg} onError={setError} />
        <div className="row"><button className="btn" onClick={() => void snapshot()}>Make a Backup Now</button><button className="btn" onClick={() => void downloadArchive()}>Save an Archive of This {V().Project}</button></div>
        {backupMsg && <div className="notice" role="status" style={{ marginTop: '0.75rem' }}>{backupMsg}</div>}
      </section>

        </>) },
        { title: 'The Café', content: <CafeSettingsPage /> },
      ]} />

      <p className="small faint" style={{ margin: '2rem 0 1rem' }}>{BRAND.name}, version {__APP_VERSION__}</p>

      <div className="save-bar" role="region" aria-label="Save Settings">
        <button className="btn write" onClick={() => void save()}>Save Settings</button>
        {/* A save that was refused says so right here, beside the button, not only at the top of the page. */}
        {error
          ? <span role="alert" className="save-bar-status save-bar-error">Not saved. {error}</span>
          : <span role="status" className="save-bar-status">{saved && !dirty ? saved : dirty ? 'You have changes not saved yet.' : 'Everything here is saved.'}</span>}
      </div>
    </div></div>
  );
}

// The Sounding Board is off until she turns it on, per novel; prose is shared only if she says so (R-A-108).
function AiSettings({ ctx }: { ctx: Ctx }) {
  const [st, setSt] = useState<any>(null);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/ai`).then(setSt).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]);
  const set = (patch: Record<string, unknown>) => api.patch(`/api/projects/${ctx.projectId}/ai`, patch).then(setSt).catch((e) => setError(e.message));
  async function saveKey(k: string | null) {
    setError('');
    try {
      const r = await api.put('/api/ai/key', { key: k });
      setKey(''); await load();
      if (k && r.kept === false) setError('Your key works for now, but this computer could not store it securely, so you will need to enter it again next time.');
    } catch (e) { setError((e as Error).message); }
  }
  if (!st) return null;
  return (
    <section className="section settings-section" id="set-collab" aria-label="The Sounding Board">
      {SOUNDING_BOARD_SWITCH
        ? <><p style={{ marginTop: 0 }}><span className="saves-now board-state">On</span></p>{!st.keySet && <p>Add your Claude key, then choose the novels it works with.</p>}</>
        : <><h2>The Sounding Board <span className="saves-now">Takes effect right away</span></h2>
          <p className="small muted">A thinking partner that reads your decisions, guardrails and open questions before it answers. It is built to coach, not to write your book: its words stay in the conversation, and its suggestions wait for you. It uses your own Claude API key.</p></>}
      {error && <div className="notice error" role="alert">{error}</div>}
      <div className="row">
        {st.keySet ? <span className="small">Your key is set.</span> : <input type="password" autoComplete="off" placeholder="Claude API key" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Claude API Key" style={{ maxWidth: 320 }} />}
        {st.keySet ? <button className="btn small" onClick={() => void saveKey(null)}>Remove Key</button> : <button className="btn small" disabled={!key.trim()} onClick={() => void saveKey(key)}>Use This Key</button>}
      </div>
      <p className="small faint">{(window as any).storyCanon?.isDesktop ? 'The key is kept in Windows secure storage.' : 'In this preview the key is kept only while the program is open.'}</p>
      <label className="row"><input type="checkbox" checked={st.enabled} onChange={(e) => void set({ enabled: e.target.checked })} />Use the Sounding Board with {ctx.project.title}</label>
      <p className="small muted" style={{ marginTop: 0 }}>When you ask about something, that record goes to Claude with your question.</p>
      <label className="row"><input type="checkbox" checked={st.shareManuscript} disabled={!st.enabled} onChange={(e) => void set({ shareManuscript: e.target.checked })} />Also Share the Prose of a Scene When I Ask About That Scene</label>
      <fieldset className="board-may" disabled={!st.enabled}>
        <legend>What the Sounding Board May Do</legend>
        <p className="small muted">Each one on its own. Turn off what you don't want, and the Sounding Board keeps to it, whatever is said in a conversation.</p>
        {([['brainstorm', 'Help Me Brainstorm', 'What-ifs and ideas of its own.'], ['teach', 'Teach Me', 'Explains craft, methods and terms as they come up.'], ['examples', 'Show Me Examples', 'Short passages that show a technique, labeled "One way it could be done." Never your scene.'], ['critique', 'Critique My Work', 'Says plainly what is not working yet, and why.']] as const).map(([k, label, help]) => (
          <label key={k} className="choice"><input type="checkbox" checked={st.may?.[k] !== false} onChange={(e) => void set({ may: { [k]: e.target.checked } })} /><span><strong>{label}</strong><small>{help}</small></span></label>
        ))}
        <p className="board-promises-head">Promises It Keeps, Whatever Is On</p>
        <ul className="board-promises small">
          <li><strong>It doesn't write your story.</strong> It never drafts your scenes or continues your pages, and nothing it says goes onto your page.</li>
          <li><strong>It doesn't decide for you.</strong> Its ideas wait as suggestions until you say yes.</li>
          <li><strong>It reads your pages only if you let it</strong>, with Also Share the Prose of a Scene When I Ask About That Scene, above.</li>
        </ul>
      </fieldset>
      <fieldset className="model-choice">
        <legend>Which Claude Answers</legend>
        <p className="small muted">Each question is billed to your own key. Longer questions and longer answers cost more.</p>
        {MODELS.map(([m, name, help]) => (
          <label key={m} className="choice">
            <input type="radio" name="model" checked={st.model === m} onChange={() => void set({ model: m })} />
            <span><strong>{name}</strong><small>{help}</small></span>
          </label>
        ))}
      </fieldset>
      {SOUNDING_BOARD_SWITCH && <div className="row board-off"><button className="btn link small" onClick={() => void turnSoundingBoard(false).catch((e) => setError(e.message))}>Turn Off the Sounding Board</button><span className="small muted">Your conversations stay in your library.</span></div>}
    </section>
  );
}

// Turning the Sounding Board on or off changes what the whole program shows, so the window reopens
// on this same Settings page with everything read afresh.
async function turnSoundingBoard(on: boolean) {
  await api.put('/api/sounding-board', { on });
  try { sessionStorage.setItem('ns-open-view', 'settings'); } catch { /* ignore */ }
  window.location.reload();
}

// Mosaic & Ink: the Sounding Board's page while it is off. What it does, and the switch.
function SoundingBoardOff() {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  return (
    <section className="section settings-section" id="set-collab" aria-label="The Sounding Board">
      <p style={{ marginTop: 0 }}><span className="saves-now board-state">Off</span></p>
      <p>Think your story out loud. The Sounding Board is an AI thinking partner that talks through a scene, a character or an open question with you, and it already knows what you have decided.</p>
      <h3>With the Sounding Board</h3>
      <ul className="small board-list">
        <li>Ask about any record, beat or scene, right where you are.</li>
        <li>Talk a stuck scene through until you see the way forward.</li>
        <li>It keeps your decisions, guardrails and open questions in mind, so you never explain your story twice.</li>
        <li>Its ideas arrive as suggestions. You choose what stays.</li>
        <li>Bring in story conversations you had in Claude or ChatGPT.</li>
      </ul>
      <p className="board-line">Use it responsibly.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <div className="row"><button className="btn" onClick={() => setAsking(true)}>Turn On the Sounding Board</button><span className="small muted">Uses your own Claude key.</span></div>
      {asking && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="board-on-h" onKeyDown={(e) => { if (e.key === 'Escape') setAsking(false); }}>
          <div className="dialog">
            <h2 id="board-on-h">Turn On the Sounding Board?</h2>
            <p>You will find it here:</p>
            <ul className="board-list">
              <li><strong>Ask about this</strong> on records, beats and scenes</li>
              <li><strong>Conversations</strong> in Views</li>
              <li><strong>About you</strong> in Settings, so it knows how to talk with you</li>
              <li><strong>The Sounding Board</strong> chapter in Help</li>
            </ul>
            <p>Next, add your Claude key and choose the novels it works with.</p>
            <div className="row">
              <button className="btn write" autoFocus onClick={() => void turnSoundingBoard(true).catch((e) => { setAsking(false); setError(e.message); })}>Turn It On</button>
              <button className="btn" onClick={() => setAsking(false)}>Not Now</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// Settings that belong to her, not to one novel: her craft shelf, her methods, and the stages a book can be in.
function AuthorLevel({ ctx, books, setBooks, stages, setStages }: { ctx: Ctx; books: any[] | null; setBooks: (f: (b: any[] | null) => any[] | null) => void; stages: string | null; setStages: (s: string) => void }) {
  const set = (i: number, patch: any) => setBooks((b) => (b ?? []).map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <section className="section settings-section" id="set-all" aria-label={V().kind === 'novel' ? 'For All My Novels' : 'For All My Projects'}>
      <h2>{V().kind === 'novel' ? 'For All My Novels' : 'For All My Projects'}</h2>
      <h3 className="small">My Craft Shelf</h3>
      <p className="small muted">The books and teachers you learn from.{HAS_AI ? ' The Sounding Board starts here when it points you to where to learn more, by title and author only.' : ' Keep them here, with what you use each one for.'}</p>
      {books && (
        <div role="group" aria-label="My Craft Shelf" className="craft-shelf">
          <div className="shelf-row shelf-head" aria-hidden="true"><span>Title</span><span>Author</span><span>What I Use It For</span><span /></div>
          {books.map((b, i) => (
            <div key={i} className="shelf-row">
              <input type="text" aria-label="Title" value={b.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Title" />
              <input type="text" aria-label="Author" value={b.author} onChange={(e) => set(i, { author: e.target.value })} placeholder="Author" />
              <textarea rows={2} aria-label="I Use It For" value={b.useFor} onChange={(e) => set(i, { useFor: e.target.value })} placeholder="What I use it for" />
              <button className="btn link small" onClick={() => setBooks((x) => (x ?? []).filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <div className="row"><button className="btn small" onClick={() => setBooks((x) => [...(x ?? []), { title: '', author: '', useFor: '' }])}>Add a Book</button></div>
        </div>
      )}
      <h3 className="small" style={{ marginTop: '1.5rem' }}>My Methods</h3>
      <p className="small muted">Methods from any teacher or book, with their own beats, questions and fields. <button className="btn link small" onClick={() => ctx.go('methods')}>Open My Methods</button></p>
      <h3 className="small" style={{ marginTop: '1.5rem' }}>Stages a Book Can Be In</h3>
      <p className="small muted">The stages you choose from on each book's cover, one per line.</p>
      <textarea rows={6} aria-label="Stages, One Per Line" value={stages ?? ''} onChange={(e) => setStages(e.target.value)} style={{ maxWidth: 360 }} />
    </section>
  );
}

/** Where backups go. In the desktop app she picks the folder with the system's own picker; anywhere she can write is fine. */
function BackupPlace({ onMsg, onError }: { onMsg: (m: string) => void; onError: (m: string) => void }) {
  const [loc, setLoc] = useState<any>(null);
  const [typed, setTyped] = useState('');
  const load = () => api.get('/api/backups/location').then(setLoc).catch((e) => onError(e.message));
  useEffect(() => { void load(); }, []);
  const desktop = (window as any).storyCanon;
  async function use(dir: string | null) {
    try {
      const r = await api.put('/api/backups/location', { dir });
      onMsg(dir ? `Backups now go to ${r.dir}. The first one is already there, checked.` : 'Backups go to the usual place again.');
      setTyped(''); await load();
    } catch (e) { onError((e as Error).message); }
  }
  async function choose() {
    const dir = await desktop.chooseFolder();
    if (dir) await use(dir);
  }
  if (!loc) return null;
  return (
    <div className="backup-place">
      <p className="small" style={{ margin: '0 0 0.4rem' }}><span className="muted">Backups go to</span> <code>{loc.dir}</code>{!loc.chosen && <span className="muted">, the usual place</span>}</p>
      <div className="row">
        {desktop?.chooseFolder ? <button className="btn small" onClick={() => void choose()}>Choose a Folder</button> : (
          <>
            <input type="text" aria-label="Backup Folder" placeholder="A folder path, such as D:\\Backups" value={typed} onChange={(e) => setTyped(e.target.value)} style={{ maxWidth: 360 }} />
            <button className="btn small" disabled={!typed.trim()} onClick={() => void use(typed)}>Use This Folder</button>
          </>
        )}
        {loc.chosen && <button className="btn link small" onClick={() => void use(null)}>Back to the Usual Place</button>}
      </div>
      <p className="small faint" style={{ margin: '0.3rem 0 0.8rem' }}>A second drive, a USB stick or a synced folder such as OneDrive keeps a copy safe even if this computer is not.</p>
    </div>
  );
}

/** Her own notes for the push coach: one per line. They mix in with the coach's notes, about one ordinary day in four. */
function OwnCoachNotes({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/coach/own-notes`).then((r) => { const t = r.notes.join('\n'); setText(t); setSaved(t); }).catch(() => setText('')); }, [ctx.projectId]);
  if (text == null) return null;
  async function save() {
    const r = await api.put(`/api/projects/${ctx.projectId}/coach/own-notes`, { notes: (text ?? '').split('\n') });
    const t = r.notes.join('\n'); setText(t); setSaved(t);
    setMsg(r.notes.length ? `Saved. ${r.notes.length === 1 ? 'Your note' : `Your ${r.notes.length} notes`} will mix in with the coach's.` : 'Saved. The coach will use only its own notes.');
  }
  return (
    <div className="field" style={{ marginTop: '0.75rem' }}>
      <span><b>Your Own Notes for the Coach</b></span>
      <p className="small muted" style={{ margin: '0.15rem 0 0.35rem' }}>One per line. A line that keeps you going, something a mentor told you, why this book matters. They mix in with the coach's notes on ordinary days, and they come with this novel to your other computer.</p>
      <textarea rows={4} value={text} onChange={(e) => { setText(e.target.value); setMsg(''); }} aria-label="Your Own Notes for the Coach" placeholder="For example: Finish the draft. Fix it later." />
      <div className="row small" style={{ marginTop: '0.35rem' }}>
        <button className="btn small" disabled={text === saved} onClick={() => void save()}>Save My Notes</button>
        {msg && <span className="muted" role="status">{msg}</span>}
      </div>
    </div>
  );
}

const localDay = (x = new Date()) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const plusDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' });
const spanDays = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;

/** The fields of a push: its name, days, words and whether it has a real deadline. */
function PushFields({ p, set }: { p: any; set: (p: any) => void }) {
  const days = p.start && p.end ? spanDays(p.start, p.end) : 0;
  const perDay = days > 0 && p.words ? Math.ceil(Number(p.words) / days) : 0;
  return (<>
    <div className="cols">
      <label className="field"><span>Name It</span><input type="text" value={p.name} maxLength={60} onChange={(e) => set({ ...p, name: e.target.value })} placeholder="For example: Spring push" /></label>
      <label className="field"><span>First Day</span><input type="date" value={p.start} onChange={(e) => set({ ...p, start: e.target.value })} /></label>
      <label className="field"><span>Last Day</span><input type="date" value={p.end} onChange={(e) => set({ ...p, end: e.target.value })} /></label>
      <label className="field"><span>Words to Write in It</span><input type="number" value={p.words ?? ''} onChange={(e) => set({ ...p, words: e.target.value ? Number(e.target.value) : null })} /></label>
    </div>
    <label className="small coach-check deadline-check"><input type="checkbox" checked={!!p.deadline} onChange={(e) => set({ ...p, deadline: e.target.checked })} /><span><b>This push has a real deadline</b> (a contest, a due date, November). Its end date stays put if you pause.</span></label>
    {perDay > 0 && <p className="small push-perday">That is about {perDay.toLocaleString()} words a day for {days} day{days === 1 ? '' : 's'}. It is your daily goal on those days only; the rest of the time, your everyday goal applies. If a day comes up short, the difference is shared by the days after it, and on Where was I? you can set a lighter day or a rest day ahead of time.</p>}
  </>);
}

/** Starting points for a push: change anything after. `from` is the first day it may begin. */
function PushStarts({ from, onPick }: { from: string; onPick: (p: any) => void }) {
  const y = Number(from.slice(0, 4)) + (from > `${from.slice(0, 4)}-11-01` ? 1 : 0);
  return (
    <div className="row small">
      <button className="btn small" onClick={() => onPick({ name: 'Thirty Days', start: from, end: plusDays(from, 29), words: 30000, deadline: false })}>30 days from {from === localDay() ? 'today' : longDate(from)}</button>
      <button className="btn small" onClick={() => onPick({ name: 'November', start: `${y}-11-01`, end: `${y}-11-30`, words: 50000, deadline: true })}>November, 50,000 Words</button>
      <button className="btn small" onClick={() => onPick({ name: '', start: from, end: from, words: null, deadline: false })}>My Own Dates</button>
    </div>
  );
}

/**
 * A writing push in Settings. A push that is running can be changed, paused or ended early, never replaced:
 * a new push waits until it ends. Its next push can be planned to begin after it.
 */
function PushSettings({ ctx, s, setS, onAction }: { ctx: Ctx; s: any; setS: (x: any) => void; onAction: (next: any) => void }) {
  const today = localDay();
  const p = s.push;
  const running = !!p && !p.endedEarly && p.start <= today && today <= p.end;
  const pause = running ? (p.pauses ?? []).find((x: any) => x.from <= today && today < x.back) : null;
  // A push that ended (or was ended early) is shown as done, with what it came to, until a new one is set.
  const lastEarly = !p && s.pastPushes?.length && s.pastPushes[s.pastPushes.length - 1].endedEarly ? s.pastPushes[s.pastPushes.length - 1] : null;
  const shown = p ?? lastEarly;
  const ended = !!shown && (!!shown.endedEarly || today > shown.end);
  const [mode, setMode] = useState<'' | 'pause' | 'end'>('');
  const [back, setBack] = useState(() => plusDays(today, 3));
  const [extend, setExtend] = useState<boolean | null>(null);
  const [err, setErr] = useState('');
  const [endedSaid, setEndedSaid] = useState('');
  useEffect(() => {
    if (!ended || !shown) { setEndedSaid(''); return; }
    api.get(`/api/projects/${ctx.projectId}/shelves`).then((list: any[]) => {
      const sh = list.find((x) => x.start === shown.start && x.name === shown.name);
      if (sh) {
        const t = Math.max(0, sh.total), g = sh.goal;
        setEndedSaid(!g ? `${t.toLocaleString()} words.` : t > g ? `${t.toLocaleString()} words. Goal of ${g.toLocaleString()} met, ${(t - g).toLocaleString()} extra.` : t === g ? `${t.toLocaleString()} words. Goal met.` : `${t.toLocaleString()} of ${g.toLocaleString()} words.`);
      }
    }).catch(() => setEndedSaid(''));
  }, [ctx.projectId, ended, shown?.start, shown?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = shown?.name || 'your push';
  const extendOn = extend ?? !p?.deadline;
  const away = back > today ? spanDays(today, back) - 1 : 0;
  async function act(path: string, body: any) {
    setErr('');
    try { const next = await api.post(`/api/projects/${ctx.projectId}/push/${path}`, body); setMode(''); onAction(next); }
    catch (e) { setErr((e as Error).message); }
  }
  const nextFrom = p && !ended ? plusDays(p.end, 1) : today;
  return (<>
    {running && <>
      <p className="settings-sub">The Push You're In</p>
      {pause && <div className="push-slip"><p className="pen-title">{name} is paused until {longDate(pause.back)}.</p><p className="small" style={{ margin: '4px 0 0' }}>Nothing is asked of you until then. <button className="btn link small" onClick={() => void act('resume', {})}>Come Back Now</button></p></div>}
      <PushFields p={p} set={(x) => setS({ ...s, push: x })} />
      <p className="muted small">Changing these edits this push; fixing its name or moving its last day never makes a second book.</p>
      {mode === '' && <div className="row small">
        {!pause && <button className="btn small" onClick={() => { setMode('pause'); setExtend(null); }}>Pause This Push</button>}
        <button className="btn small" onClick={() => setMode('end')}>End This Push Early</button>
        <span className="grow" />
        {!s.nextPush && <button className="btn link small" onClick={() => setS({ ...s, nextPush: { name: '', start: nextFrom, end: plusDays(nextFrom, 29), words: null, deadline: false } })}>Plan Your Next Push</button>}
      </div>}
      {mode === 'pause' && <div className="push-slip" role="group" aria-label={`Pause ${name}`}>
        <p className="pen-title">Pause {name}</p>
        <p className="coach-body">Stepping away is allowed. Coming back is the promise. Pick the day you'll be back.</p>
        <label className="field" style={{ maxWidth: '16rem' }}><span>Back On</span><input type="date" value={back} min={plusDays(today, 1)} onChange={(e) => setBack(e.target.value)} /></label>
        <p className="small" style={{ margin: '0.6rem 0 0.2rem' }}><b>When you come back:</b></p>
        <label className="small push-choice"><input type="radio" name="push-end" checked={extendOn} onChange={() => setExtend(true)} /><span>{p.deadline ? 'Move the last day anyway' : 'Move the last day out by the days I pause, so I keep the full push'}{away > 0 ? <span className="muted"> (it would end {longDate(plusDays(p.end, away))})</span> : null}.</span></label>
        <label className="small push-choice"><input type="radio" name="push-end" checked={!extendOn} onChange={() => setExtend(false)} /><span>Keep the last day, {longDate(p.end)}, and share the words left over the days that remain.{p.deadline ? ' This push has a real deadline, so this is chosen for you.' : ''}</span></label>
        <p className="muted small" style={{ margin: '0.5rem 0 0' }}>While it's paused there is no daily goal and the coach stays quiet. Anything you write still counts toward the push.</p>
        <div className="row small"><button className="btn small" disabled={!(back > today)} onClick={() => void act('pause', { back, extend: extendOn })}>Pause Until {back > today ? longDate(back) : '...'}</button><button className="btn link small" onClick={() => setMode('')}>Never Mind</button></div>
      </div>}
      {mode === 'end' && <div className="push-slip" role="group" aria-label={`End ${name} early`}>
        <p className="pen-title">End {name} early?</p>
        <p className="coach-body">Only end it if you need to. Needing a few days off is what a pause is for.</p>
        <p className="small" style={{ margin: '0.4rem 0' }}>{name} goes to your Finished shelf as it stands, marked ended early. Every word stays in your book.</p>
        <div className="row small"><button className="btn small" onClick={() => void act('end', {})}>Yes, End This Push</button><button className="btn link small" onClick={() => setMode('')}>Keep Going</button>{!pause && <button className="btn link small" onClick={() => { setMode('pause'); setExtend(null); }}>Pause It Instead</button>}</div>
      </div>}
      {s.nextPush && <>
        <p className="settings-sub">Your Next Push</p>
        <p className="muted small">It begins on its own first day, after {name} ends.</p>
        <PushFields p={s.nextPush} set={(x) => setS({ ...s, nextPush: x })} />
        <div className="row small"><button className="btn link small" onClick={() => setS({ ...s, nextPush: null })}>Don't Plan a Next Push</button></div>
      </>}
    </>}
    {p && !running && !ended && <>
      <p className="settings-sub">Your Next Push</p>
      <PushFields p={p} set={(x) => setS({ ...s, push: x })} />
      <div className="row small"><button className="btn link small" onClick={() => setS({ ...s, push: null })}>Don't Plan This Push</button></div>
    </>}
    {ended && <>
      <div className="push-slip"><p className="pen-title">{name} {shown.endedEarly ? 'ended early' : 'ended'} {longDate(shown.endedEarly ? shown.endedEarly.on : shown.end)}.</p>{endedSaid && <p className="pen-line">{endedSaid} It's on your Finished shelf.</p>}</div>
      <p className="small" style={{ margin: '0.6rem 0 0.4rem' }}><b>Plan your next push.</b> Start from one of these, then change anything:</p>
      <PushStarts from={today} onPick={(x) => setS({ ...s, push: x })} />
    </>}
    {!p && !ended && <div className="push-starts">
      <p className="small" style={{ margin: '0 0 0.4rem' }}><b>Plan a writing push.</b> Start from one of these, then change anything:</p>
      <PushStarts from={today} onPick={(x) => setS({ ...s, push: x })} />
    </div>}
    {err && <p className="notice error small">{err}</p>}
  </>);
}
