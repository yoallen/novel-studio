import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { currentEditor, onEditorChange, selectRange, textMap } from './flush';
import { echoes, watch, longSentences, DEFAULT_WATCH_WORDS } from '../core/revise';
import { DoorNote } from './Door';
import { readingParts, firstLineOf } from '../core/readaloud';

// Read it back: hear the page, and see echoes, watch words and long sentences. It points; it never changes a word.
export function ReadBack({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState('');
  const [names, setNames] = useState<string[]>([]);
  const [watchList, setWatchList] = useState<string[]>(ctx.settings?.watchWords ?? DEFAULT_WATCH_WORDS);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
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
/** Voices grouped by accent, English first, so she can find a voice like her characters' or her own. */
function voiceGroups(voices: SpeechSynthesisVoice[]) {
  const m = new Map<string, SpeechSynthesisVoice[]>();
  for (const v of voices) { const k = accentOf(v.lang); m.set(k, [...(m.get(k) ?? []), v]); }
  return [...m.entries()].sort(([a], [b]) => (a.startsWith('English') === b.startsWith('English') ? a.localeCompare(b) : a.startsWith('English') ? -1 : 1));
}
const voiceLabel = (v: SpeechSynthesisVoice) => `${v.name.replace(/^Microsoft |^Google /, '')}${v.localService ? '' : ' (online)'}`;

function VoiceSelect({ voices, value, onChange, label, empty }: { voices: SpeechSynthesisVoice[]; value: string; onChange: (v: string) => void; label: string; empty: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="voice-select">
      <option value="">{empty}</option>
      {voiceGroups(voices).map(([g, vs]) => <optgroup key={g} label={g}>{vs.map((v) => <option key={v.name} value={v.name}>{voiceLabel(v)}</option>)}</optgroup>)}
    </select>
  );
}

function ReadAloud({ text, ctx }: { text: string; ctx: Ctx }) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  const saved = ctx.settings?.readAloud ?? { narrator: '', cast: {} };
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [narrator, setNarrator] = useState<string>(() => saved.narrator || (() => { try { return localStorage.getItem('ns-voice') ?? ''; } catch { return ''; } })());
  const [cast, setCast] = useState<Record<string, string>>(saved.cast ?? {});
  const [rate, setRate] = useState<number>(() => { try { return Number(localStorage.getItem('ns-rate') ?? '1') || 1; } catch { return 1; } });
  const [state, setState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [follow, setFollow] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [people, setPeople] = useState<{ id: string; title: string; names: string[] }[]>([]);
  useEffect(() => {
    if (!synth) return;
    const load = () => setVoices(synth.getVoices());
    load(); synth.addEventListener?.('voiceschanged', load);
    return () => { synth.removeEventListener?.('voiceschanged', load); synth.cancel(); };
  }, [synth]);
  useEffect(() => { try { localStorage.setItem('ns-rate', String(rate)); } catch { /* ignore */ } }, [rate]);
  useEffect(() => {
    api.get(`/api/projects/${ctx.projectId}/elements`).then((els: any[]) => setPeople(els.filter((e) => e.kind === 'character').map((e) => {
      let aliases: string[] = []; try { aliases = JSON.parse(e.attrs_json || '{}').aliases ?? []; } catch { /* none */ }
      return { id: e.id, title: String(e.title), names: [String(e.title), ...String(e.title).split(/\s+/).filter((w: string) => w.length > 2), ...aliases] };
    }))).catch(() => {});
  }, [ctx.projectId]);
  const parts = useMemo(() => readingParts(text, people), [text, people]);
  const voiceFor = (name: string) => voices.find((x) => x.name === name);
  async function keep(next: { narrator: string; cast: Record<string, string> }) {
    setNarrator(next.narrator); setCast(next.cast);
    try { await api.patch(`/api/projects/${ctx.projectId}/settings`, { readAloud: next }); void ctx.refreshProject(); } catch { /* the choice still holds while the window is open */ }
  }
  if (!synth) return <p className="small muted">Reading aloud is not available here.</p>;
  /** Say a short line in one voice, so she can hear it before she chooses. */
  function sample(name: string, line: string) {
    synth!.cancel();
    const u = new SpeechSynthesisUtterance(line);
    const v = voiceFor(name); if (v) u.voice = v; u.rate = rate;
    synth!.speak(u);
  }
  function speak(fromCursor: boolean) {
    synth!.cancel();
    const ed = currentEditor();
    let start = 0;
    if (fromCursor && ed) {
      const m = textMap(ed);
      const pos = ed.state.selection.from;
      for (let i = 0; i <= m.text.length; i++) { const p = m.toPos(i); if (p != null && p >= pos) { start = i; break; } }
    }
    // Each part in its own voice: the narrator's, or the voice she gave the character who says it.
    const queue = parts.filter((p) => p.start + p.text.length > start).map((p) => (p.start < start ? { ...p, text: p.text.slice(start - p.start), start } : p));
    if (!queue.length) return;
    queue.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.text);
      const v = voiceFor((p.speaker && cast[p.speaker]) || narrator);
      if (v) u.voice = v;
      u.rate = rate;
      u.onboundary = (e) => {
        if (!follow || e.name !== 'word') return;
        const a = p.start + e.charIndex;
        const len = e.charLength || (/^[\p{L}\p{N}'’]+/u.exec(text.slice(a))?.[0].length ?? 1);
        selectRange(a, a + len);
      };
      if (i === queue.length - 1) { u.onend = () => setState('idle'); }
      u.onerror = () => setState('idle');
      synth!.speak(u);
    });
    setState('speaking');
  }
  const firstSentence = (text.match(/[^.!?\n]{12,}[.!?]/)?.[0] ?? 'The lighthouse at Gull Point had not been lit in eleven years.').trim();
  const missing = [narrator, ...Object.values(cast)].filter((n) => n && !voiceFor(n));
  const speaking = new Set(parts.filter((p) => p.speaker).map((p) => p.speaker));
  return (
    <section className="section" aria-label="Read Aloud">
      <h3 className="small">Hear It</h3>
      <p className="small muted">Your ear catches what your eye skims: rhythm, repetition, a joke's timing, a voice that slips.</p>
      <div className="row small">
        {state === 'idle' && <><button className="btn small" onClick={() => speak(false)}>Read the Scene</button><button className="btn link small" onClick={() => speak(true)}>From the Cursor</button></>}
        {state === 'speaking' && <><button className="btn small" onClick={() => { synth.pause(); setState('paused'); }}>Pause</button><button className="btn link small" onClick={() => { synth.cancel(); setState('idle'); }}>Stop</button></>}
        {state === 'paused' && <><button className="btn small" onClick={() => { synth.resume(); setState('speaking'); }}>Go On</button><button className="btn link small" onClick={() => { synth.cancel(); setState('idle'); }}>Stop</button></>}
      </div>
      <div className="row small" style={{ marginTop: '0.4rem' }}>
        <label className="row">Speed <input type="range" min={0.6} max={1.6} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Speed" style={{ width: 90 }} /></label>
        <label className="row"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />Follow Along</label>
      </div>
      <p className="small voice-now">Read by {narrator ? voiceLabel(voiceFor(narrator) ?? ({ name: narrator, localService: true } as SpeechSynthesisVoice)) : 'the default voice'}{Object.keys(cast).length ? `, with ${Object.keys(cast).length === 1 ? 'one character in a voice of their own' : `${Object.keys(cast).length} characters in voices of their own`}` : ''}. <button className="btn link small" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>Choose Voices</button></p>
      {choosing && (
        <div className="voices" role="group" aria-label="Choose Voices">
          {voices.length === 0 ? <p className="small muted">No voices are installed on this computer yet. See how to add them below.</p> : (<>
            <div className="voice-row">
              <span className="voice-who">The Narrator</span>
              <VoiceSelect voices={voices} value={narrator} onChange={(v) => void keep({ narrator: v, cast })} label="The Narrator's Voice" empty="The default voice" />
              <button className="btn link small" onClick={() => sample(narrator, firstSentence)}>Hear a Sample</button>
            </div>
            {people.length > 0 && <p className="small muted voice-note">Give a character a voice of their own, and their dialogue is read in it. A line of dialogue goes to the character named beside it.</p>}
            {people.map((p) => (
              <div key={p.id} className="voice-row">
                <span className="voice-who">{p.title}{speaking.has(p.id) && <span className="faint small"> speaks on this page</span>}</span>
                <VoiceSelect voices={voices} value={cast[p.id] ?? ''} onChange={(v) => { const c = { ...cast }; if (v) c[p.id] = v; else delete c[p.id]; void keep({ narrator, cast: c }); }} label={`${p.title}'s Voice`} empty="The narrator's voice" />
                <button className="btn link small" onClick={() => sample(cast[p.id] || narrator, firstLineOf(parts, p.id) || `My name is ${p.title}.`)}>Hear a Sample</button>
              </div>
            ))}
          </>)}
          {missing.length > 0 && <p className="small notice">A voice you chose on another computer is not on this one: {missing.join(', ')}. The default voice reads in its place.</p>}
          <p className="small muted voice-note">Voices come from this computer; each is listed under its accent. Voices marked <em>online</em> need the internet. To add more on Windows, open Windows <strong>Settings</strong>, then <strong>Time &amp; language</strong>, then <strong>Speech</strong>, and under <strong>Manage voices</strong> choose <strong>Add voices</strong>. English voices from many countries, and other languages, are free to add.</p>
        </div>
      )}
    </section>
  );
}
