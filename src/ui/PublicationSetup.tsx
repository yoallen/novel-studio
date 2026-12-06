import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { PUB_KITS, pubKitOf, type PubKit } from '../core/kits';
import { TeachFold } from './Press';

// Publication Setup: what a newsletter, magazine, newspaper or blog needs decided, in place of the novel's
// genres and story types. A kit fills in the usual answers; every one stays hers to change.

const n = (x: number) => x.toLocaleString('en-US');
const FREQ: [string, string][] = [['', 'Not decided'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['biweekly', 'Every Two Weeks'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['occasional', 'When I Have Something to Say']];
const DELIVERY: [string, string][] = [['email', 'Email'], ['print', 'Print'], ['web', 'The Web'], ['social', 'Social Media']];

const TEACH = {
  promise: { label: 'The Promise', what: 'What every issue gives the reader, in one sentence. Not what you will write about: what they get.', why: 'Readers subscribe to a promise and stay while it is kept. It is also how you decide what does not belong.', mistake: 'A list of topics. "Writing, faith and design" is a topic list; a promise says what the reader walks away with.', example: 'Every week, what is happening on the water and in the town, so you are never the last to know.' },
  audience: { label: 'Who It Is For', what: 'The one kind of reader you are writing to, described as a person.', why: 'Writing to everyone sounds like writing to no one. A clear reader decides your words, your length and your tone.', mistake: '"Anyone who is interested." Name who they are and what they want.', example: 'People on both sides of the water who want the harbor news before the ferry does.' },
  voice: { label: 'The Voice', what: 'How the publication sounds, in a few words, and how it never sounds.', why: 'A steady voice is why readers feel they know you. It is also what lets more than one writer sound like one publication.', mistake: 'Adjectives everyone would claim ("friendly, informative"). Say what you would never do, too.', example: 'Plain-spoken and dry, like Cyrus at the harbor office. Never breathless; never a press release.' },
  tagline: { label: 'Tagline', what: 'A short line under the name, on the masthead.', why: 'It tells a new reader in a glance what this is.', mistake: 'A slogan that could sit on any publication.', example: 'The harbor, the island and the town, every Thursday.' },
};

export function PublicationSetup({ ctx }: { ctx: Ctx }) {
  const [m, setM] = useState<any>(null);
  const [depts, setDepts] = useState<string[]>([]);
  const [pick, setPick] = useState<PubKit>(PUB_KITS[0]!);
  const [kitOpen, setKitOpen] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const base = `/api/projects/${ctx.projectId}/press`;
  useEffect(() => {
    api.get(`${base}/masthead`).then((x) => { setM(x); setKitOpen(!x.kit); const k = pubKitOf(x.kit); if (k) setPick(k); }).catch((e) => setError(e.message));
    api.get(`${base}/departments`).then(setDepts).catch(() => {});
  }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (patch: any, note = '') => { setError(''); try { setM(await api.put(`${base}/masthead`, { value: { ...m, ...patch } })); if (note) setMsg(note); } catch (e) { setError((e as Error).message); } };
  const useKit = async () => {
    const k = pick;
    const merged = [...new Set([...depts, ...k.departments])];
    try {
      setDepts(await api.put(`${base}/departments`, { value: merged }));
      await save({ kit: k.key, type: k.key, frequency: m.frequency || k.frequency, delivery: m.delivery.length ? m.delivery : k.delivery, issueWords: m.issueWords || Math.round((k.issue.low + k.issue.high) / 2 / 100) * 100, pieceWords: m.pieceWords || Math.round((k.piece.low + k.piece.high) / 2 / 100) * 100 },
        `The ${k.name} Kit is set up. Every part of it is a choice on this page, yours to change.`);
      setKitOpen(false);
    } catch (e) { setError((e as Error).message); }
  };
  if (!m) return <div className="scroll"><div className="content"><p className="muted">Opening Publication Setup.</p></div></div>;
  const chosen = pubKitOf(m.kit);
  const Txt = ({ k, area }: { k: keyof typeof TEACH; area?: boolean }) => {
    const t = TEACH[k];
    return (
      <div className="field press-field">
        <label><span>{t.label}</span>
          {area ? <textarea rows={2} defaultValue={m[k]} key={`${k}-${m[k]}`} onBlur={(e) => { if (e.target.value !== m[k]) void save({ [k]: e.target.value }); }} />
            : <input type="text" defaultValue={m[k]} key={`${k}-${m[k]}`} onBlur={(e) => { if (e.target.value !== m[k]) void save({ [k]: e.target.value }); }} />}
        </label>
        <TeachFold t={t} />
      </div>
    );
  };
  return (
    <div className="scroll"><div className="content pub-setup" style={{ maxWidth: 980 }}>
      <button className="btn link small" onClick={() => ctx.go('settings')}>Settings</button>
      <h1>How {ctx.project?.title ?? 'This Publication'} Is Set Up</h1>
      <p className="muted">What kind of publication this is, how often it comes out, who it is for and what it promises them. Everything here is optional and saves the moment you change it. Nothing you have written is ever hidden or removed by a change here.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      {msg && <div className="notice" role="status">{msg}</div>}

      {kitOpen ? (
        <section className="section kit" aria-label="Start From a Kit?">
          <h2>Start From a Kit?</h2>
          <p className="muted">A kit fills in what publications like yours usually have: how often they come out, how they reach readers, their departments and their usual lengths. Change any of it, any time.</p>
          <div className="kit-choices" role="radiogroup" aria-label="Kits">
            {PUB_KITS.map((k) => (
              <button key={k.key} role="radio" aria-checked={pick.key === k.key} className="kit-choice" onClick={() => setPick(k)}>
                <span className="kit-name">{k.name}</span><span className="kit-sub">{k.line}</span>
              </button>
            ))}
          </div>
          <div className="kit-detail">
            <section className="kit-on" aria-label={`The ${pick.name} Kit Turns On`}>
              <h3>The {pick.name} Kit Turns On</h3>
              <ul>
                <li><strong>How often:</strong> {FREQ.find(([f]) => f === pick.frequency)?.[1]}.</li>
                <li><strong>How it reaches readers:</strong> {pick.delivery.map((d) => DELIVERY.find(([x]) => x === d)?.[1]).join(' and ')}.</li>
                {pick.departments.length > 0 && <li><strong>Departments:</strong> {pick.departments.join(', ')}.</li>}
                {pick.turnsOn.map((t) => <li key={t}>{t}.</li>)}
              </ul>
            </section>
            <section className="kit-length" aria-label="Typical Length">
              <h3>Typical Length</h3>
              <p>An issue usually runs <strong>{n(pick.issue.low)} to {n(pick.issue.high)}</strong> words, and a piece <strong>{n(pick.piece.low)} to {n(pick.piece.high)}</strong>. {pick.note}</p>
              <p className="small muted">Common ranges, not rules. Your readers decide what is right.</p>
            </section>
          </div>
          <div className="row">
            <button className="btn write" onClick={() => void useKit()}>Use the {pick.name} Kit</button>
            <button className="btn link" onClick={() => { setKitOpen(false); if (!m.kit) void save({ kit: 'none' }); }}>Start With Nothing Set Up</button>
          </div>
        </section>
      ) : (
        <p className="small kit-line"><span className="muted">{chosen ? `Started from the ${chosen.name} Kit.` : 'Started with nothing set up.'}</span>{' '}
          <button className="btn link small" onClick={() => setKitOpen(true)}>{chosen ? 'Choose Another Kit' : 'Start From a Kit'}</button></p>
      )}

      <section className="section" aria-label="What It Is">
        <h2>What It Is</h2>
        <div className="row pub-row">
          <label className="field"><span>Kind of Publication</span>
            <select value={m.type} onChange={(e) => void save({ type: e.target.value })}>
              <option value="">Not decided</option>{PUB_KITS.map((k) => <option key={k.key} value={k.key}>{k.name}</option>)}<option value="zine">Zine</option><option value="bulletin">Bulletin</option>
            </select></label>
          <label className="field"><span>How Often</span>
            <select value={m.frequency} onChange={(e) => void save({ frequency: e.target.value })}>{FREQ.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        <fieldset className="pub-delivery"><legend>How It Reaches Readers</legend>
          {DELIVERY.map(([k, l]) => (
            <label key={k} className="row small"><input type="checkbox" checked={m.delivery.includes(k)} onChange={(e) => void save({ delivery: e.target.checked ? [...m.delivery, k] : m.delivery.filter((x: string) => x !== k) })} />{l}</label>
          ))}
          <p className="small muted">With Email ticked, Export opens on Email Newsletter (.html). With only The Web, it opens on Markdown, which pastes into most blog editors.</p>
        </fieldset>
      </section>

      <section className="section" aria-label="Its Readers and Its Promise">
        <h2>Its Readers and Its Promise</h2>
        <Txt k="audience" area />
        <Txt k="promise" area />
        <Txt k="voice" area />
      </section>

      <section className="section" aria-label="The Masthead">
        <h2>The Masthead</h2>
        <p className="small muted">The name block at the top of every issue. The name itself is the project's title; change it in Settings.</p>
        <Txt k="tagline" />
        <div className="field press-field"><label><span>Publisher or Byline</span>
          <input type="text" defaultValue={m.publisher} key={`pub-${m.publisher}`} placeholder="Who it comes from" onBlur={(e) => { if (e.target.value !== m.publisher) void save({ publisher: e.target.value }); }} /></label></div>
        <div className="row pub-row">
          <label className="field"><span>How Issues Are Numbered</span>
            <select value={m.naming} onChange={(e) => void save({ naming: e.target.value })}><option value="number">Issue 1, Issue 2</option><option value="volume">Vol. 1, No. 1</option></select></label>
          {m.naming === 'volume' && <label className="field"><span>This Volume</span><input type="number" min={1} defaultValue={m.volume} key={`v-${m.volume}`} onBlur={(e) => { const v = Number(e.target.value) || 1; if (v !== m.volume) void save({ volume: v }); }} /></label>}
        </div>
        <p className="small muted">New issues take this numbering. Rename any issue in the Binder; a name you give it stays.</p>
      </section>

      <section className="section" aria-label="Usual Lengths">
        <h2>Usual Lengths</h2>
        <div className="row pub-row">
          <label className="field"><span>An Issue, in Words</span><input type="text" inputMode="numeric" defaultValue={m.issueWords ? n(m.issueWords) : ''} key={`iw-${m.issueWords}`} placeholder="1,000" onBlur={(e) => { const v = Number(e.target.value.replace(/[^\d]/g, '')) || 0; if (v !== m.issueWords) void save({ issueWords: v }); }} /></label>
          <label className="field"><span>A Piece, in Words</span><input type="text" inputMode="numeric" defaultValue={m.pieceWords ? n(m.pieceWords) : ''} key={`pw-${m.pieceWords}`} placeholder="600" onBlur={(e) => { const v = Number(e.target.value.replace(/[^\d]/g, '')) || 0; if (v !== m.pieceWords) void save({ pieceWords: v }); }} /></label>
        </div>
        <p className="small muted">A new piece's article card starts from the usual piece length; change it on any piece. The Editorial Calendar shows each issue's words against the usual issue length.</p>
      </section>

      <section className="section" aria-label="Departments">
        <h2>Departments</h2>
        <p className="small muted">{depts.length ? depts.join(', ') : 'None yet.'} Add, rename or remove them in the Editorial Calendar.</p>
        <button className="btn link small" onClick={() => ctx.go('calendar')}>Open the Editorial Calendar</button>
      </section>
    </div></div>
  );
}
