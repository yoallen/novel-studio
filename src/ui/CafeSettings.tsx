// The Café's page in Settings: kept for all the writer's novels, and in effect the moment she changes it.
import { useEffect, useState } from 'react';
import { api } from './api';
import { cafeChanged, SERVICE_NAMES } from './Cafe';
import type { CafeMood, CafeSettings, Feel } from './cafePlayer';
import { GENRE_FAMILIES, ALL_GENRES } from '../core/genres';
import { HAS_AI } from '../edition';

// What the built-in music can sound like. A Little of Everything drifts through the first five.
const FEEL_NAMES: Record<Feel, string> = { mix: 'A Little of Everything', moody: 'Moody', light: 'Light', tense: 'Tense', tender: 'Tender', joyful: 'Joyful', mysterious: 'Mysterious', wistful: 'Wistful', hopeful: 'Hopeful', dreamy: 'Dreamy', somber: 'Somber' };
// Five more feels are composed and waiting for Yolanda to hear them (2026-12-04); they join this list once she has.
const SHOWN: Feel[] = ['mix', 'moody', 'light', 'tense', 'tender', 'joyful'];

export function CafeSettingsPage() {
  const [s, setS] = useState<CafeSettings | null>(null);
  const [error, setError] = useState('');
  const [own, setOwn] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [choosing, setChoosing] = useState<number | null>(null);
  useEffect(() => { api.get('/api/cafe').then(setS).catch((e) => setError((e as Error).message)); }, []);
  async function save(patch: Partial<CafeSettings>) {
    setError('');
    const before = s;
    setS((x) => (x ? { ...x, ...patch } : x)); // shown at once, kept behind it
    try { setS(await api.put('/api/cafe', patch)); cafeChanged(); } catch (e) { setS(before); setError((e as Error).message); }
  }
  if (!s) return error ? <p className="notice error" role="alert">{error}</p> : null;
  const desktop = (window as any).storyCanon;
  const setMood = (i: number, patch: Partial<CafeMood>) => setS({ ...s, moods: s.moods.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const keepMoods = (moods = s.moods) => void save({ moods });
  const toggle = (g: string) => void save({ genres: s.genres.includes(g) ? s.genres.filter((x) => x !== g) : [...s.genres, g] });
  const mine = s.genres.filter((g) => !ALL_GENRES.includes(g));
  const families = showAll ? GENRE_FAMILIES : GENRE_FAMILIES.filter((f, i) => i < 6 || f.genres.some((g) => s.genres.includes(g)));

  return (
    <section className="section settings-section" id="set-cafe">
      <h2>The Café <span className="saves-now">Takes effect right away</span></h2>
      <p className="muted" style={{ maxWidth: '40rem' }}>Music for the mood of the scene you are writing. Give a scene its mood on The Café's card at the foot of the Binder, and the music follows you from scene to scene. A scene keeps the mood of the one before it until you choose another.</p>
      <label className="check" style={{ margin: '0.8rem 0 1.4rem' }}><input type="checkbox" checked={s.on} onChange={(e) => void save({ on: e.target.checked })} /> <strong>Turn On The Café</strong></label>

      <h3>The Music</h3>
      <fieldset className="plain" style={{ display: 'grid', gap: '0.45rem', margin: '0.5rem 0 1.4rem' }}>
        <legend className="sr-only">Where the Music Comes From</legend>
        {([['builtin', 'Built In', 'soft instrumental music, written for each mood as it plays'], ['mine', 'My Music', 'a folder of songs on this computer for each mood'], ['streaming', 'My Streaming Playlists', 'a playlist for each mood, opened in your music app'], ['none', 'No Music', 'the moods stay with your scenes, quietly']] as const).map(([v, name, what]) => (
          <label key={v}><input type="radio" name="cafe-source" checked={s.source === v} onChange={() => void save({ source: v })} /> <strong>{name}</strong>: {what}</label>
        ))}
      </fieldset>

      <h3>Your Moods and Playlists</h3>
      <p className="muted small" style={{ maxWidth: '40rem' }}>Name them anything: a feeling, a kind of music, or a mix.{s.source === 'builtin' ? <> <strong>Sounds Like</strong> chooses what the built-in music plays for each one.</> : s.source === 'streaming' ? ' Give each one its playlist.' : s.source === 'mine' ? ' Give each one a folder of songs.' : ''}{HAS_AI ? <> <strong>Genres for Song Suggestions</strong> shapes what the Sounding Board suggests for it.</> : ''}</p>
      <div className="cafe-moods">
        {s.moods.map((m, i) => {
          const genres = m.genres ?? [];
          const setGenres = (g: string[]) => { const moods = s.moods.map((x, j) => (j === i ? { ...x, genres: g } : x)); setS({ ...s, moods }); keepMoods(moods); };
          return (
            <div className={`mood-row source-${s.source}`} key={i}>
              <label>Mood<input type="text" value={m.name} maxLength={40} onChange={(e) => setMood(i, { name: e.target.value })} onBlur={() => keepMoods()} /></label>
              {s.source === 'builtin' && (
                <label>Sounds Like<select value={m.feel} onChange={(e) => { const moods = s.moods.map((x, j) => (j === i ? { ...x, feel: e.target.value as Feel } : x)); setS({ ...s, moods }); keepMoods(moods); }}>
                  {[...SHOWN, ...(SHOWN.includes(m.feel) ? [] : [m.feel])].map((k) => <option key={k} value={k}>{FEEL_NAMES[k]}</option>)}
                </select></label>
              )}
              {s.source === 'streaming' && (
                <label>Playlist Link<input type="url" value={m.playlist} placeholder="Paste a playlist link" onChange={(e) => setMood(i, { playlist: e.target.value.trim() })} onBlur={() => keepMoods()} /></label>
              )}
              {s.source === 'mine' && (
                <div className="mood-folder"><span className="small">My Music</span>
                  <div>{m.folder ? <code>{m.folder}</code> : <span className="muted">No folder yet</span>}{' '}
                    {desktop?.chooseFolder
                      ? <button className="btn link small" onClick={async () => { const dir = await desktop.chooseFolder(`Songs for ${m.name}`); if (dir) { const moods = s.moods.map((x, j) => (j === i ? { ...x, folder: dir } : x)); setS({ ...s, moods }); keepMoods(moods); } }}>Choose a Folder</button>
                      : <input type="text" aria-label={`Folder for ${m.name}`} placeholder="A folder path, such as D:\Music\Rainy" defaultValue={m.folder} onBlur={(e) => { const moods = s.moods.map((x, j) => (j === i ? { ...x, folder: e.target.value.trim() } : x)); keepMoods(moods); }} style={{ maxWidth: 320 }} />}
                  </div>
                </div>
              )}
              <div className="mood-more">
                {HAS_AI && <>
                  <span className="small">Genres for Song Suggestions:</span>
                  {genres.length ? <span className="chips">{genres.map((g) => <button key={g} type="button" className="chip" aria-pressed onClick={() => setGenres(genres.filter((x) => x !== g))} title="Remove from this mood">{g}</button>)}</span> : <span className="muted small">All the music you love</span>}
                  <button className="btn link small" aria-expanded={choosing === i} onClick={() => setChoosing(choosing === i ? null : i)}>{choosing === i ? 'Done' : genres.length ? 'Change' : 'Choose Genres'}</button>
                </>}
                {s.moods.length > 1 && <button className="btn link small" onClick={() => keepMoods(s.moods.filter((_x, j) => j !== i))}>Remove This Mood</button>}
              </div>
              {HAS_AI && choosing === i && (
                <div className="mood-genres">
                  {s.genres.length
                    ? <><p className="muted small">From the music you love. Choose the ones that fit {m.name}.</p>
                      <div className="chips">{s.genres.map((g) => <button key={g} type="button" className="chip" aria-pressed={genres.includes(g)} onClick={() => setGenres(genres.includes(g) ? genres.filter((x) => x !== g) : [...genres, g])}>{g}</button>)}</div></>
                    : <p className="muted small">Choose the music you love under <strong>Music You Love</strong> on this page, and pick from it here for each mood.</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="row" style={{ marginBottom: '1.6rem' }}><button className="btn small" onClick={() => { let n = 1; while (s.moods.some((m) => m.name === `New Mood ${n}`)) n++; keepMoods([...s.moods, { name: `New Mood ${n}`, feel: 'mix', folder: '', playlist: '', genres: [] }]); }}>Add a Mood</button></div>
      {s.source === 'streaming' && <p className="muted small" style={{ maxWidth: '40rem', marginTop: '-0.8rem' }}>Playlist links can come from Amazon Music, Spotify, Apple Music or YouTube Music. When a scene's mood changes, The Café opens that mood's playlist in your music app.</p>}

      {HAS_AI && (
        <>
          <h3>Song Suggestions</h3>
          <p className="muted" style={{ maxWidth: '40rem' }}>Tell The Café what you love, and the Sounding Board suggests songs for each mood. Every suggestion opens right in your music service. Click <strong>Suggest Songs</strong> on The Café's card.</p>
          <label className="field" style={{ maxWidth: '20rem' }}><span>Your Music Service</span>
            <select value={s.service} onChange={(e) => void save({ service: e.target.value as CafeSettings['service'] })}>
              {Object.entries(SERVICE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="check" style={{ margin: '0.4rem 0 1.2rem' }}><input type="checkbox" checked={s.words} onChange={(e) => void save({ words: e.target.checked })} /> Include Songs With Words</label>

          <h3>Music You Love</h3>
          <p className="muted small" style={{ margin: '0.2rem 0 0.6rem' }}>Choose as many as you like.</p>
          {families.map((f) => {
            const n = f.genres.filter((g) => s.genres.includes(g)).length;
            return (
              <div key={f.family}>
                <p className="genre-family">{f.family}{n > 0 && <small>{n} chosen</small>}</p>
                <div className="chips">{f.genres.map((g) => <button key={g} type="button" className="chip" aria-pressed={s.genres.includes(g)} onClick={() => toggle(g)}>{g}</button>)}</div>
              </div>
            );
          })}
          {!showAll && <div className="row"><button className="btn link small" onClick={() => setShowAll(true)}>Show Every Family</button></div>}
          <p className="genre-family">Your Own{mine.length > 0 && <small>{mine.length} added</small>}</p>
          <div className="chips">{mine.map((g) => <button key={g} type="button" className="chip" aria-pressed onClick={() => toggle(g)}>{g}</button>)}</div>
          <div className="row">
            <input type="text" aria-label="Add Your Own" placeholder="Any kind of music, in your words" value={own} maxLength={60} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && own.trim()) { void save({ genres: [...s.genres, own.trim()] }); setOwn(''); } }} style={{ maxWidth: 300 }} />
            <button className="btn small" disabled={!own.trim()} onClick={() => { void save({ genres: [...s.genres, own.trim()] }); setOwn(''); }}>Add Your Own</button>
          </div>
        </>
      )}
      {!HAS_AI && <p className="small" style={{ marginTop: '1rem', maxWidth: '40rem' }}>The Café can also suggest songs for each mood from the music you love. Turn on the Sounding Board on its page here in Settings, and Song Suggestions appear on this page.</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
    </section>
  );
}
