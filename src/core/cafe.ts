// The Café (Yolanda, 2026-12-03): music for the mood of the scene you are writing.
// The music comes from the program itself, from the writer's own music, or from her streaming playlists, one for each
// mood. Each scene can carry a mood; a scene without one keeps the mood of the scene before it. Her moods are her own:
// she can rename them and add more. With the Sounding Board on, it suggests songs for a mood from the music she loves.
// The Café's settings belong to the writer, not to one novel, so they are kept for all her novels.

import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, extname, relative, sep } from 'node:path';
import { Store, Row, ValidationError } from './store.js';
import type { Collaborator, AiTool } from './ai.js';
import { ALL_GENRES } from './genres.js';

/** The five sounds the built-in music can take. A writer's own mood borrows one of them. */
export const FEELS = ['mix', 'moody', 'light', 'tense', 'tender', 'joyful', 'mysterious', 'wistful', 'hopeful', 'dreamy', 'somber'] as const;
export type Feel = (typeof FEELS)[number];
export const SERVICES = { amazon: 'Amazon Music', spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music' } as const;
export type Service = keyof typeof SERVICES;

export interface CafeMood { name: string; feel: Feel; folder: string; playlist: string; genres: string[] }
export interface CafeSettings {
  on: boolean;
  source: 'builtin' | 'mine' | 'streaming' | 'none';
  volume: number;
  moods: CafeMood[];
  genres: string[];
  service: Service;
  words: boolean;
}

export const DEFAULT_MOODS: CafeMood[] = [
  { name: 'Moody', feel: 'moody', folder: '', playlist: '', genres: [] },
  { name: 'Light', feel: 'light', folder: '', playlist: '', genres: [] },
  { name: 'Tense', feel: 'tense', folder: '', playlist: '', genres: [] },
  { name: 'Tender', feel: 'tender', folder: '', playlist: '', genres: [] },
  { name: 'Joyful', feel: 'joyful', folder: '', playlist: '', genres: [] },
];
export const DEFAULT_CAFE: CafeSettings = { on: false, source: 'builtin', volume: 0.35, moods: DEFAULT_MOODS, genres: [], service: 'amazon', words: false };

const AUDIO = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav', '.flac', '.webm']);
export const AUDIO_TYPES: Record<string, string> = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.webm': 'audio/webm' };

export interface SongSuggestion { title: string; artist: string; why: string }

const SUGGEST: AiTool = {
  name: 'suggest_songs',
  description: 'Suggest real, existing recorded songs for a writer to play while writing a scene of a given mood.',
  input_schema: {
    type: 'object',
    properties: {
      songs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'The exact title of a real, released recording.' },
            artist: { type: 'string', description: 'The performing artist of that recording.' },
            why: { type: 'string', description: 'One short sentence on how it feels, in plain words. No em dashes.' },
          },
          required: ['title', 'artist', 'why'],
        },
      },
    },
    required: ['songs'],
  },
};

export class Cafe {
  constructor(private store: Store, private ai: Collaborator) {}

  get(): CafeSettings {
    const r = this.store.db.prepare("SELECT value_json FROM settings WHERE key='cafe'").get() as Row | undefined;
    const s = r ? (JSON.parse(r.value_json as string) as Partial<CafeSettings>) : {};
    const moods = Array.isArray(s.moods) && s.moods.length ? s.moods.map((m) => ({ name: String(m.name ?? '').trim(), feel: (FEELS as readonly string[]).includes(m.feel) ? m.feel : 'moody', folder: String(m.folder ?? ''), playlist: String(m.playlist ?? ''), genres: Array.isArray(m.genres) ? [...new Set(m.genres.map((g) => String(g).trim()).filter(Boolean))].slice(0, 40) : [] })).filter((m) => m.name) : DEFAULT_MOODS;
    return {
      on: !!s.on,
      source: (['builtin', 'mine', 'streaming', 'none'] as const).includes(s.source as never) ? s.source! : 'builtin',
      volume: typeof s.volume === 'number' ? Math.min(1, Math.max(0, s.volume)) : DEFAULT_CAFE.volume,
      moods: moods.length ? moods : DEFAULT_MOODS,
      genres: Array.isArray(s.genres) ? [...new Set(s.genres.map((g) => String(g).trim()).filter(Boolean))].slice(0, 200) : [],
      service: s.service && s.service in SERVICES ? s.service : 'amazon',
      words: !!s.words,
    };
  }

  set(patch: Partial<CafeSettings>): CafeSettings {
    const now = this.get();
    const next = { ...now, ...patch };
    if (patch.moods) {
      const names = new Set<string>();
      next.moods = patch.moods.map((m) => ({ ...m, name: String(m.name).trim().slice(0, 40), genres: Array.isArray(m.genres) ? m.genres : [] })).filter((m) => m.name && !names.has(m.name.toLowerCase()) && names.add(m.name.toLowerCase()));
      if (!next.moods.length) throw new ValidationError('The Café needs at least one mood.');
      for (const m of next.moods) if (m.playlist && !/^https:\/\//i.test(m.playlist)) throw new ValidationError(`The playlist for ${m.name} needs to be a link that starts with https://.`);
    }
    // A renamed mood keeps its scenes: every scene that had the old name takes the new one.
    if (patch.moods && patch.moods.length === now.moods.length) {
      now.moods.forEach((old, i) => {
        const nu = next.moods[i];
        if (nu && old.name !== nu.name) this.store.db.prepare('UPDATE scenes SET cafe_mood=? WHERE cafe_mood=?').run(nu.name, old.name);
      });
    }
    this.store.db.prepare("INSERT INTO settings(key,value_json) VALUES ('cafe',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run(JSON.stringify(next));
    return this.get();
  }

  private mood(name: string): CafeMood {
    const m = this.get().moods.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!m) throw new ValidationError(`There is no mood called ${name} in The Café.`);
    return m;
  }

  /** The songs in the folder the writer chose for a mood, and the folders inside it, in a steady order. */
  tracks(name: string): string[] {
    const m = this.mood(name);
    if (!m.folder || !existsSync(m.folder)) return [];
    const out: string[] = [];
    const walk = (dir: string, depth: number) => {
      let names: string[] = [];
      try { names = readdirSync(dir); } catch { return; }
      for (const n of names.sort()) {
        if (n.startsWith('.')) continue;
        const p = join(dir, n);
        let st; try { st = statSync(p); } catch { continue; }
        if (st.isDirectory() && depth < 3) walk(p, depth + 1);
        else if (st.isFile() && AUDIO.has(extname(n).toLowerCase())) out.push(relative(m.folder, p));
        if (out.length >= 2000) return;
      }
    };
    walk(m.folder, 0);
    return out;
  }

  /** One song from a mood's folder: only ever a file inside the folder she chose. */
  file(name: string, n: number): { path: string; type: string } {
    const m = this.mood(name);
    const list = this.tracks(name);
    const rel = list[n];
    if (rel === undefined) throw new ValidationError('That song is no longer in the folder.');
    const root = resolve(m.folder);
    const path = resolve(root, rel);
    if (path !== root && !path.startsWith(root + sep)) throw new ValidationError('That song is not in the folder you chose.');
    return { path, type: AUDIO_TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream' };
  }

  /** Songs for a mood, from the Sounding Board, shaped by the music she loves. */
  async suggest(projectId: string, name: string, exclude: string[] = []): Promise<SongSuggestion[]> {
    const s = this.get();
    const m = this.mood(name);
    // Each mood can have its own genres; without them, all the music she loves.
    const genres = m.genres.length ? m.genres : s.genres.length ? s.genres : ['Instrumental music of any kind'];
    const content = [
      m.feel === 'mix' ? `The writer is working on a scene whose mood she calls "${m.name}": a mix, no one feeling.` : `The writer is working on a scene whose mood she calls "${m.name}" (it should feel ${m.feel}).`,
      `Music she loves: ${genres.join(', ')}.`,
      s.words ? 'Songs with words are welcome, along with instrumentals.' : 'Instrumental recordings only: no songs with sung words, because words compete with her own.',
      'Suggest 6 real, released recordings that fit this mood and her taste, good to write to: steady, not jarring. Mix well-known and lesser-known artists.',
      exclude.length ? `She has already been given these, so suggest others: ${exclude.slice(0, 60).join('; ')}.` : '',
    ].filter(Boolean).join('\n');
    const out = await this.ai.callTool(projectId, {
      system: 'You suggest music for a novelist to write to. Only suggest recordings you are confident exist, with the correct title and performing artist. Never invent a title. Plain words, no em dashes.',
      content, tool: SUGGEST, maxTokens: 1200,
    });
    const songs = ((out?.songs as SongSuggestion[] | undefined) ?? [])
      .map((x) => ({ title: String(x.title ?? '').trim(), artist: String(x.artist ?? '').trim(), why: String(x.why ?? '').replace(/\s*[—–]\s*/g, ', ').trim() }))
      .filter((x) => x.title && x.artist);
    const seen = new Set(exclude.map((e) => e.toLowerCase()));
    return songs.filter((x) => !seen.has(`${x.title} by ${x.artist}`.toLowerCase())).slice(0, 8);
  }
}

/** A link that finds a song in the writer's own music service. */
export function findLink(service: Service, title: string, artist: string): string {
  const q = encodeURIComponent(`${title} ${artist}`);
  switch (service) {
    case 'spotify': return `https://open.spotify.com/search/${q}`;
    case 'apple': return `https://music.apple.com/us/search?term=${q}`;
    case 'youtube': return `https://music.youtube.com/search?q=${q}`;
    default: return `https://music.amazon.com/search/${q}`;
  }
}

export const KNOWN_GENRES = new Set(ALL_GENRES);
