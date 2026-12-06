import { useEffect, useMemo, useRef, useState } from 'react';
import { BookReader } from './BookReader';
import { api } from './api';
import type { Ctx } from './App';
import { currentEditor, onEditorChange, selectRange, textMap } from './flush';
import { echoes, watch, longSentences, DEFAULT_WATCH_WORDS } from '../core/revise';
import { DoorNote } from './Door';
import { readingParts, firstLineOf } from '../core/readaloud';
import { VoicePlayer, isOnline, type ReadPart, type PlayHooks } from './voicePlayer';

// Read it back: hear the page, and see echoes, watch words and long sentences. It points; it never changes a word.
export function ReadBack({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState('');
  const [names, setNames] = useState<string[]>([]);
  const [watchList, setWatchList] = useState<string[]>(ctx.settings?.watchWords ?? DEFAULT_WATCH_WORDS);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [asBook, setAsBook] = useState(false);
  const cursor = useRef<Record<string, number>>({});

  useEffect(() => {
    let timer = 0;
    let off: (() => void) | null = null;
    const attach = () => {
      off?.();
      const ed = currentEditor();
      if (!ed) return;
      const read = () => setText(textMap(ed).text);
      read();
      const h = () => { window.clearTimeout(timer); timer = window.setTimeout(read, 900); };
      ed.on('update', h);
      off = () => ed.off('update', h);
    };
    attach();
    const un = onEditorChange(attach);
    return () => { un(); off?.(); window.clearTimeout(timer); };
  }, []);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/elements`).then((els) => setNames(els.filter((e: any) => ['character', 'location'].includes(e.kind)).flatMap((e: any) => String(e.title).split(/\s+/)))).catch(() => {}); }, [ctx.projectId]);

  const ech = useMemo(() => echoes(text, { ignore: names }).slice(0, 25), [text, names]);
  const watched = useMemo(() => watch(text, watchList), [text, watchList]);
  const long = useMemo(() => longSentences(text), [text]);
  // Until she changes it, the list is the program's starter list, and says so.
  const starter = watchList.length === DEFAULT_WATCH_WORDS.length && watchList.every((w, i) => w === DEFAULT_WATCH_WORDS[i]);
  const cycle = (key: string, ranges: [number, number][]) => {
    const i = (cursor.current[key] ?? -1) + 1;
    const r = ranges[i % ranges.length]!;
    cursor.current[key] = i % ranges.length;
    selectRange(r[0], r[1]);
  };
  async function saveWatch() {
    const list = draft.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
    try { await api.patch(`/api/projects/${ctx.projectId}/settings`, { watchWords: list }); setWatchList(list); setEditing(false); await ctx.refreshProject(); } catch { /* keep editing */ }
  }

  return (
    <div className="readback">
      <h2 className="small" style={{ marginTop: 0 }}>Read It Back</h2>
      {ctx.currentSceneId && (
        <nav aria-label="How to Read" className="read-how small">
          <span aria-current="page">Down the Page</span>
          <button className="btn link small" onClick={() => setAsBook(true)}>As a Book</button>
        </nav>
      )}
      {asBook && ctx.currentSceneId && <BookReader ctx={ctx} sceneId={ctx.currentSceneId} onClose={() => setAsBook(false)} />}
      <ReadAloud text={text} ctx={ctx} />
      <DoorNote ctx={ctx} what="echoes, watch words and long sentences">
      <section className="section" aria-label="Echoes">
        <h3 className="small">Echoes</h3>
        <p className="small muted">The same word close together. Sometimes that is rhythm; sometimes it is an echo. Click to step through them.</p>
        {ech.length === 0 ? <p className="small faint">None close together right now.</p> : (
          <div className="row small">{ech.map((e) => <button key={e.key} className="chip" onClick={() => cycle(`e:${e.key}`, e.ranges)} title={e.words.join(', ')}>{e.words[0]} ×{e.count}</button>)}</div>
        )}
      </section>
      <section className="section" aria-label="Your Watch Words">
        <h3 className="small">Your Watch Words</h3>
        {editing ? (
          <>
            <textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Watch Words, One Per Line or Separated by Commas" />
            <div className="row small"><button className="btn small" onClick={() => void saveWatch()}>Save</button><button className="btn link small" onClick={() => setEditing(false)}>Cancel</button></div>
          </>
        ) : (
          <>
            {watchList.length === 0
              ? <p className="small muted">Your watch list is empty. Add the words you lean on too often, and they will be pointed out here.</p>
              : <p className="small muted">{starter ? `A starter list of words many writers lean on: ${watchList.slice(0, 3).join(', ')} and ${watchList.length - 3} more. Change it to make it yours.` : `Your own list of ${watchList.length} word${watchList.length === 1 ? '' : 's'} and phrases.`}</p>}
            {watchList.length > 0 && (watched.length === 0 ? <p className="small faint">{starter ? 'None of the starter words on this page.' : 'None of your watch words on this page.'}</p> : <div className="row small">{watched.map((w) => <button key={w.phrase} className="chip" onClick={() => cycle(`w:${w.phrase}`, w.ranges)}>{w.phrase} ×{w.count}</button>)}</div>)}
            <button className="btn link small" onClick={() => { setDraft(watchList.join('\n')); setEditing(true); }}>{watchList.length === 0 ? 'Add Watch Words' : 'Change the List'}</button>
          </>
        )}
      </section>
      <section className="section" aria-label="Long Sentences">
        <h3 className="small">Long Sentences</h3>
        {long.length === 0 ? <p className="small faint">Nothing over 40 words.</p> : long.map((l, i) => (
          <button key={i} className="btn link small" style={{ display: 'block', textAlign: 'left' }} onClick={() => selectRange(l.range[0], l.range[1])}>{l.words} words: {l.preview}…</button>
        ))}
      </section>
      </DoorNote>
    </div>
  );
}

/** A voice's accent in plain words, such as "English (United Kingdom)", from its language tag. */
function accentOf(lang: string) {
  try { const n = new Intl.DisplayNames(['en'], { type: 'language', languageDisplay: 'standard' }).of(lang.replace('_', '-')); if (n) return n; } catch { /* fall through */ }
  return lang || 'Other';
}
/** Every voice she can choose, from this computer or from a service she connected, in one shape. */
interface Voice { id: string; label: string; group: string; from: 'computer' | 'azure' | 'elevenlabs' }
interface OnlineVoice { id: string; provider: 'azure' | 'elevenlabs'; name: string; accent: string; gender: string; about: string }
interface OnlineStatus { azure: { connected: boolean; region: string | null }; elevenlabs: { connected: boolean }; voices: OnlineVoice[]; errors: string[] }
const SERVICE = { azure: 'Microsoft Azure', elevenlabs: 'ElevenLabs' } as const;
const fromComputer = (v: SpeechSynthesisVoice): Voice => ({ id: v.name, label: `${v.name.replace(/^Microsoft |^Google /, '')}${v.localService ? '' : ' (online)'}`, group: accentOf(v.lang), from: 'computer' });
const fromService = (v: OnlineVoice): Voice => ({ id: v.id, label: [v.name, v.gender && v.gender.toLowerCase(), v.about].filter(Boolean).join(', '), group: `${v.accent}, from ${SERVICE[v.provider]}`, from: v.provider });
/** Voices grouped by accent, English first, so she can find a voice like her characters' or her own. Computer voices come before online ones. */
function voiceGroups(voices: Voice[]) {
  const m = new Map<string, Voice[]>();
  for (const v of voices) m.set(v.group, [...(m.get(v.group) ?? []), v]);
  const rank = (g: string, vs: Voice[]) => (vs[0]!.from === 'computer' ? 0 : 2) + (g.startsWith('English') ? 0 : 1);
  return [...m.entries()].sort(([a, va], [b, vb]) => rank(a, va) - rank(b, vb) || a.localeCompare(b));
}

function VoiceSelect({ voices, value, onChange, label, empty }: { voices: Voice[]; value: string; onChange: (v: string) => void; label: string; empty: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="voice-select">
      <option value="">{empty}</option>
      {voiceGroups(voices).map(([g, vs]) => <optgroup key={g} label={g}>{vs.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>)}
    </select>
  );
}

/** Connect Microsoft Azure or ElevenLabs with her own key. The key is tried before it is kept. */
function ConnectVoices({ status, onChanged }: { status: OnlineStatus | null; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [azKey, setAzKey] = useState(''); const [azRegion, setAzRegion] = useState('');
  const [elKey, setElKey] = useState('');
  const [busy, setBusy] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('');
  async function put(which: 'azure' | 'elevenlabs', payload: object, done: string) {
    setBusy(which); setErr(''); setNote('');
    try {
      const r = await api.put('/api/voices/keys', payload);
      setNote(r.kept === false ? `${done} It works while the program is open, but this computer could not keep the key safely, so you will need to enter it again next time.` : done);
      setAzKey(''); setElKey(''); onChanged();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }
  const az = status?.azure.connected, el = status?.elevenlabs.connected;
  return (
    <div className="voice-connect">
      <p className="small voice-note">
        {az || el ? <>Online voices from {[az && 'Microsoft Azure', el && 'ElevenLabs'].filter(Boolean).join(' and ')} are in the lists above. </> : <>Want more voices, or more accents? </>}
        <button className="btn link small" aria-expanded={open} onClick={() => setOpen(!open)}>Connect Online Voices</button>
      </p>
      {open && (
        <div className="voice-connect-body">
          <p className="small muted">An online voice service reads in natural-sounding voices with many accents. You use your own account, so any cost is between you and the service. When an online voice reads, the passage being read is sent to that service and nothing else is. Voices from this computer never leave it.</p>
          <section aria-label="Microsoft Azure" className="voice-service">
            <h4 className="small">Microsoft Azure</h4>
            <p className="small muted">The largest choice of English accents, including Nigeria, Kenya, South Africa, India, Ireland and more. A free account includes a monthly amount of reading. In the Azure portal, create a <strong>Speech</strong> resource, then copy one of its keys and its region.</p>
            {az ? (
              <p className="small">Connected, region {status!.azure.region}. <button className="btn link small" disabled={busy === 'azure'} onClick={() => void put('azure', { azure: null }, 'Microsoft Azure is disconnected.')}>Disconnect</button></p>
            ) : (
              <div className="row small voice-keys">
                <label className="field"><span>Key</span><input type="password" autoComplete="off" value={azKey} onChange={(e) => setAzKey(e.target.value)} /></label>
                <label className="field"><span>Region</span><input type="text" placeholder="eastus" value={azRegion} onChange={(e) => setAzRegion(e.target.value)} /></label>
                <button className="btn small" disabled={!azKey.trim() || !azRegion.trim() || busy === 'azure'} onClick={() => void put('azure', { azure: { key: azKey, region: azRegion } }, 'Microsoft Azure is connected. Its voices are in the lists above.')}>{busy === 'azure' ? 'Trying the Key' : 'Connect'}</button>
              </div>
            )}
          </section>
          <section aria-label="ElevenLabs" className="voice-service">
            <h4 className="small">ElevenLabs</h4>
            <p className="small muted">Very expressive voices, at a higher cost per word than Azure. A free account includes a small monthly amount. In ElevenLabs, open your profile and copy your key.</p>
            {el ? (
              <p className="small">Connected. <button className="btn link small" disabled={busy === 'elevenlabs'} onClick={() => void put('elevenlabs', { elevenlabs: null }, 'ElevenLabs is disconnected.')}>Disconnect</button></p>
            ) : (
              <div className="row small voice-keys">
                <label className="field"><span>Key</span><input type="password" autoComplete="off" value={elKey} onChange={(e) => setElKey(e.target.value)} /></label>
                <button className="btn small" disabled={!elKey.trim() || busy === 'elevenlabs'} onClick={() => void put('elevenlabs', { elevenlabs: elKey }, 'ElevenLabs is connected. Its voices are in the lists above.')}>{busy === 'elevenlabs' ? 'Trying the Key' : 'Connect'}</button>
              </div>
            )}
          </section>
          {note && <p className="small notice" role="status">{note}</p>}
          {err && <p className="small notice error" role="alert">{err}</p>}
          {status?.errors.map((m) => <p key={m} className="small notice error">{m}</p>)}
          <p className="small faint">Keys are kept in this computer's secure storage, never in your novel or its backups. Microsoft Azure and ElevenLabs are separate companies; this program is not affiliated with either.</p>
        </div>
      )}
    </div>
  );
}

function ReadAloud({ text, ctx }: { text: string; ctx: Ctx }) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  const saved = ctx.settings?.readAloud ?? { narrator: '', cast: {} };
  const [system, setSystem] = useState<SpeechSynthesisVoice[]>([]);
  const [online, setOnline] = useState<OnlineStatus | null>(null);
  const [narrator, setNarrator] = useState<string>(() => saved.narrator || (() => { try { return localStorage.getItem('ns-voice') ?? ''; } catch { return ''; } })());
  const [cast, setCast] = useState<Record<string, string>>(saved.cast ?? {});
  const [rate, setRate] = useState<number>(() => { try { return Number(localStorage.getItem('ns-rate') ?? '1') || 1; } catch { return 1; } });
  const [state, setState] = useState<'idle' | 'loading' | 'speaking' | 'paused'>('idle');
  const [problem, setProblem] = useState('');
  const [follow, setFollow] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [people, setPeople] = useState<{ id: string; title: string; names: string[] }[]>([]);
  const player = useMemo(() => new VoicePlayer(synth, (n) => (synth ? synth.getVoices().find((v) => v.name === n) : undefined)), [synth]);
  useEffect(() => {
    if (!synth) return;
    const load = () => setSystem(synth.getVoices());
    load(); synth.addEventListener?.('voiceschanged', load);
    return () => { synth.removeEventListener?.('voiceschanged', load); player.stop(); };
  }, [synth, player]);
  const loadOnline = () => api.get('/api/voices/online').then(setOnline).catch(() => setOnline(null));
  useEffect(() => { void loadOnline(); }, []);
  useEffect(() => { try { localStorage.setItem('ns-rate', String(rate)); } catch { /* ignore */ } }, [rate]);
  useEffect(() => {
    api.get(`/api/projects/${ctx.projectId}/elements`).then((els: any[]) => setPeople(els.filter((e) => e.kind === 'character').map((e) => {
      let aliases: string[] = []; try { aliases = JSON.parse(e.attrs_json || '{}').aliases ?? []; } catch { /* none */ }
      return { id: e.id, title: String(e.title), names: [String(e.title), ...String(e.title).split(/\s+/).filter((w: string) => w.length > 2), ...aliases] };
    }))).catch(() => {});
  }, [ctx.projectId]);
  const parts = useMemo(() => readingParts(text, people), [text, people]);
  const voices = useMemo(() => [...system.map(fromComputer), ...(online?.voices ?? []).map(fromService)], [system, online]);
  const voiceFor = (id: string) => voices.find((x) => x.id === id);
  async function keep(next: { narrator: string; cast: Record<string, string> }) {
    setNarrator(next.narrator); setCast(next.cast);
    try { await api.patch(`/api/projects/${ctx.projectId}/settings`, { readAloud: next }); void ctx.refreshProject(); } catch { /* the choice still holds while the window is open */ }
  }
  if (!synth && !online?.voices.length) return <p className="small muted">Reading aloud is not available here.</p>;
  // A voice that is not here (another computer's, or a service since disconnected) falls back to the default.
  const usable = (id: string) => (id && voiceFor(id) ? id : '');
  const hooks = (): PlayHooks => ({
    rate,
    onWord: (a, len) => { if (follow) selectRange(a, a + len); },
    onPart: (a, len, isNet) => { if (follow && isNet) selectRange(a, a + len); setState((s) => (s === 'loading' ? 'speaking' : s)); },
    onEnd: () => setState('idle'),
    onError: (m) => { setProblem(m); setState('idle'); },
  });
  function sample(id: string, line: string) {
    setProblem('');
    void player.sample(usable(id), line, rate, setProblem);
  }
  function speak(fromCursor: boolean) {
    setProblem('');
    const ed = currentEditor();
    let start = 0;
    if (fromCursor && ed) {
      const m = textMap(ed);
      const pos = ed.state.selection.from;
      for (let i = 0; i <= m.text.length; i++) { const p = m.toPos(i); if (p != null && p >= pos) { start = i; break; } }
    }
    // Each part in its own voice: the narrator's, or the voice she gave the character who says it.
    const queue: ReadPart[] = parts.filter((p) => p.start + p.text.length > start).map((p) => (p.start < start ? { ...p, text: p.text.slice(start - p.start), start } : p))
      .map((p) => ({ text: p.text, start: p.start, voice: usable((p.speaker && cast[p.speaker]) || narrator) }));
    if (!queue.length) return;
    setState(queue.some((q) => isOnline(q.voice)) ? 'loading' : 'speaking');
    void player.play(queue, hooks());
  }
  const stop = () => { player.stop(); setState('idle'); };
  const firstSentence = (text.match(/[^.!?\n]{12,}[.!?]/)?.[0] ?? 'The boat came in on the morning tide with nobody in it.').trim();
  const chosen = [narrator, ...Object.values(cast)].filter(Boolean);
  const missing = chosen.filter((n) => !voiceFor(n)).map((n) => (isOnline(n) ? `${n.startsWith('azure:') ? 'a Microsoft Azure voice' : 'an ElevenLabs voice'}` : n));
  const usesOnline = chosen.some((n) => isOnline(n) && voiceFor(n));
  const speaking = new Set(parts.filter((p) => p.speaker).map((p) => p.speaker));
  return (
    <section className="section" aria-label="Read Aloud">
      <h3 className="small">Hear It</h3>
      <p className="small muted">Your ear catches what your eye skims: rhythm, repetition, a joke's timing, a voice that slips.</p>
      <div className="row small">
        {state === 'idle' && <><button className="btn small" onClick={() => speak(false)}>Read the Scene</button><button className="btn link small" onClick={() => speak(true)}>From the Cursor</button></>}
        {state === 'loading' && <><span className="small muted" role="status">Getting the voice ready</span><button className="btn link small" onClick={stop}>Stop</button></>}
        {state === 'speaking' && <><button className="btn small" onClick={() => { player.pause(); setState('paused'); }}>Pause</button><button className="btn link small" onClick={stop}>Stop</button></>}
        {state === 'paused' && <><button className="btn small" onClick={() => { player.resume(); setState('speaking'); }}>Go On</button><button className="btn link small" onClick={stop}>Stop</button></>}
      </div>
      {problem && <p className="small notice error" role="alert">{problem}</p>}
      <div className="row small" style={{ marginTop: '0.4rem' }}>
        <label className="row">Speed <input type="range" min={0.6} max={1.6} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Speed" style={{ width: 90 }} /></label>
        <label className="row"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />Follow Along</label>
      </div>
      <p className="small voice-now">Read by {narrator && voiceFor(narrator) ? voiceFor(narrator)!.label.split(',')[0] : 'the default voice'}{Object.keys(cast).length ? `, with ${Object.keys(cast).length === 1 ? 'one character in a voice of their own' : `${Object.keys(cast).length} characters in voices of their own`}` : ''}. <button className="btn link small" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>Choose Voices</button></p>
      {usesOnline && <p className="small faint">Some voices are online: Follow Along marks the passage being read rather than each word.</p>}
      {choosing && (
        <div className="voices" role="group" aria-label="Choose Voices">
          {voices.length === 0 ? <p className="small muted">No voices are installed on this computer yet. See how to add them below.</p> : (<>
            <div className="voice-row">
              <span className="voice-who">The Narrator</span>
              <VoiceSelect voices={voices} value={voiceFor(narrator) ? narrator : ''} onChange={(v) => void keep({ narrator: v, cast })} label="The Narrator's Voice" empty="The default voice" />
              <button className="btn link small" onClick={() => sample(narrator, firstSentence)}>Hear a Sample</button>
            </div>
            {people.length > 0 && <p className="small muted voice-note">Give a character a voice of their own, and their dialogue is read in it. A line of dialogue goes to the character named beside it.</p>}
            {people.map((p) => (
              <div key={p.id} className="voice-row">
                <span className="voice-who">{p.title}{speaking.has(p.id) && <span className="faint small"> speaks on this page</span>}</span>
                <VoiceSelect voices={voices} value={voiceFor(cast[p.id] ?? '') ? cast[p.id]! : ''} onChange={(v) => { const c = { ...cast }; if (v) c[p.id] = v; else delete c[p.id]; void keep({ narrator, cast: c }); }} label={`${p.title}'s Voice`} empty="The narrator's voice" />
                <button className="btn link small" onClick={() => sample(cast[p.id] || narrator, firstLineOf(parts, p.id) || `My name is ${p.title}.`)}>Hear a Sample</button>
              </div>
            ))}
          </>)}
          {missing.length > 0 && <p className="small notice">A voice you chose is not available on this computer: {missing.join(', ')}. The default voice reads in its place.</p>}
          <p className="small muted voice-note">Voices come from this computer; each is listed under its accent. Voices marked <em>online</em> need the internet. To add more on Windows, open Windows <strong>Settings</strong>, then <strong>Time &amp; language</strong>, then <strong>Speech</strong>, and under <strong>Manage voices</strong> choose <strong>Add voices</strong>. English voices from many countries, and other languages, are free to add.</p>
          <ConnectVoices status={online} onChanged={() => void loadOnline()} />
        </div>
      )}
    </section>
  );
}
