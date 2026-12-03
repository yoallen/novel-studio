// The Café on screen (Yolanda, 2026-12-03): a small card at the foot of the Binder, a pen note in Focus,
// and songs suggested for the mood beside the page.
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { cafe, type CafeSettings, type CafeState } from './cafePlayer';
import { HAS_AI } from '../edition';

export const SERVICE_NAMES = { amazon: 'Amazon Music', spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music' } as const;

/** The Café's settings, kept fresh when they change anywhere in the window. */
export function useCafe(): [CafeSettings | null, () => void] {
  const [s, setS] = useState<CafeSettings | null>(null);
  const load = () => { api.get('/api/cafe').then(setS).catch(() => setS(null)); };
  useEffect(() => { load(); const f = () => load(); window.addEventListener('cafe-changed', f); return () => window.removeEventListener('cafe-changed', f); }, []);
  return [s, load];
}
export const cafeChanged = () => window.dispatchEvent(new Event('cafe-changed'));

function useCafeState() {
  const [st, setSt] = useState<CafeState>({ mood: null, playing: false, what: '' });
  useEffect(() => cafe.subscribe(setSt), []);
  return st;
}

/** The card at the foot of the Binder. */
export function CafeCard({ settings, sceneId, sceneMood, onMood, onSuggest }: {
  settings: CafeSettings; sceneId: string | null; sceneMood: string | null; onMood: (mood: string) => void; onSuggest: () => void;
}) {
  const st = useCafeState();
  const [vol, setVol] = useState(settings.volume);
  const [quiet, setQuiet] = useState(cafe.isQuiet);
  useEffect(() => setVol(settings.volume), [settings.volume]);
  const saveVol = (v: number) => { void api.put('/api/cafe', { volume: v }).catch(() => {}); };
  return (
    <section className="cafe-card" aria-label="The Café">
      <h2 className="cafe-title">The Café</h2>
      {sceneId && (
        <label className="cafe-mood"><span>Mood for This Scene</span>
          <select value={sceneMood ?? ''} onChange={(e) => onMood(e.target.value)}>
            {settings.moods.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </select>
        </label>
      )}
      <p className="cafe-now" aria-live="polite">{quiet ? 'Quiet' : st.what || ' '}</p>
      {settings.source !== 'streaming' && settings.source !== 'none' && (
        <input type="range" aria-label="Music Volume" min={0} max={1} step={0.01} value={vol}
          onChange={(e) => { const v = Number(e.target.value); setVol(v); cafe.setVolume(v); }}
          onPointerUp={() => saveVol(vol)} onKeyUp={() => saveVol(vol)} />
      )}
      <div className="cafe-links">
        {settings.source !== 'none' && (quiet
          ? <button className="btn link small" onClick={() => { cafe.resume(); setQuiet(false); }}>Play</button>
          : <button className="btn link small" onClick={() => { cafe.hush(); setQuiet(true); }}>Quiet</button>)}
        {HAS_AI && <button className="btn link small" onClick={onSuggest}>Suggest Songs</button>}
      </div>
    </section>
  );
}

/** In Focus: a small pen note saying what is playing. */
export function CafeNote() {
  const st = useCafeState();
  if (!st.playing || !st.what) return null;
  return <p className="cafe-note" aria-label="The Café">The Café<span>{st.what}</span></p>;
}

interface Song { title: string; artist: string; why: string }
function findLink(service: keyof typeof SERVICE_NAMES, s: Song) {
  const q = encodeURIComponent(`${s.title} ${s.artist}`);
  return { spotify: `https://open.spotify.com/search/${q}`, apple: `https://music.apple.com/us/search?term=${q}`, youtube: `https://music.youtube.com/search?q=${q}`, amazon: `https://music.amazon.com/search/${q}` }[service];
}

/** Songs for the mood, beside the page, from the Sounding Board. */
export function SongsPanel({ ctx, settings, mood, onClose }: { ctx: Ctx; settings: CafeSettings; mood: string; onClose: () => void }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/ai`).then((s) => setOn(!!s.enabled && !!s.keySet)).catch(() => setOn(false)); }, [ctx.projectId]);
  async function more() {
    setBusy(true); setError('');
    try { const got: Song[] = await api.post(`/api/projects/${ctx.projectId}/cafe/suggest`, { mood, exclude: songs.map((s) => `${s.title} by ${s.artist}`) }); setSongs((x) => [...x, ...got]); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  useEffect(() => { setSongs([]); if (on) void more(); }, [mood, on]); // eslint-disable-line react-hooks/exhaustive-deps
  const svc = SERVICE_NAMES[settings.service];
  const loves = settings.genres.length ? settings.genres.slice(0, 6).join(', ') + (settings.genres.length > 6 ? ', and more' : '') : '';
  return (
    <section className="songs-panel">
      <h2>Songs for {mood}</h2>
      {on === false ? (
        <p className="small">Song suggestions come from the Sounding Board. Turn it on in <strong>Settings</strong>, on the page <strong>The Sounding Board</strong>.</p>
      ) : (
        <>
          <p className="muted small">From the Sounding Board, for this scene's mood{loves ? ` and the music you love: ${loves}` : ''}.{settings.words ? '' : ' Instrumental only.'}</p>
          {!settings.genres.length && <p className="small">Choose the music you love on The Café's page in <strong>Settings</strong>, and these suggestions follow your taste.</p>}
          <ul className="songs">
            {songs.map((s) => (
              <li key={`${s.title}|${s.artist}`}>
                <div><strong>{s.title}</strong>, {s.artist}</div>
                {s.why && <div className="why">{s.why}</div>}
                <a className="small" href={findLink(settings.service, s)} target="_blank" rel="noreferrer">Find It on {svc}</a>
              </li>
            ))}
          </ul>
          {busy && <p className="muted small">Listening for songs…</p>}
          {error && <p className="notice error small" role="alert">{error}</p>}
          <div className="row" style={{ marginTop: '1rem' }}>
            {songs.length > 0 && <button className="btn small" disabled={busy} onClick={() => void more()}>More Like These</button>}
            <button className="btn link small" onClick={onClose}>Close</button>
          </div>
        </>
      )}
    </section>
  );
}
