// The Café: its settings, the writer's own music, a scene's mood, and song suggestions.
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freshStore } from './helpers.js';
import { Structure } from '../src/core/structure.js';
import { Ripple } from '../src/core/ripple.js';
import { Continuity } from '../src/core/continuity.js';
import { Conversations } from '../src/core/conversations.js';
import { Collaborator, AiClient } from '../src/core/ai.js';
import { Cafe, findLink, DEFAULT_MOODS } from '../src/core/cafe.js';
import { ALL_GENRES, GENRE_FAMILIES } from '../src/core/genres.js';

let env: ReturnType<typeof freshStore>;
afterEach(() => env?.cleanup());
type Req = Parameters<AiClient['create']>[0];

function setup(songs: unknown[] = []) {
  env = freshStore();
  const pid = env.brain.createProject('The Keeper of Gull Point').id as string;
  const st = new Structure(env.store, env.brain, env.ms);
  const ct = new Continuity(env.store, env.brain, env.ms, st, new Ripple(env.store, env.brain, env.ms, st));
  const calls: Req[] = [];
  const client: AiClient = { async create(req) { calls.push(req); return { content: [{ type: 'tool_use', id: 't', name: 'suggest_songs', input: { songs } }], stop_reason: 'tool_use' }; } };
  const ai = new Collaborator(env.store, env.brain, env.ms, new Conversations(env.store, env.brain), ct, () => client);
  return { pid, ai, cafe: new Cafe(env.store, ai), calls };
}

describe('The Café', () => {
  it('starts off, with five moods the writer can rename and add to', () => {
    const { cafe } = setup();
    const s = cafe.get();
    expect(s.on).toBe(false);
    expect(s.moods.map((m) => m.name)).toEqual(['Moody', 'Light', 'Tense', 'Tender', 'Joyful']);
    const next = cafe.set({ on: true, moods: [...DEFAULT_MOODS, { name: 'Dread', feel: 'tense', folder: '', playlist: 'https://music.amazon.com/user-playlists/dread', genres: [] }] });
    expect(next.on).toBe(true);
    expect(next.moods.at(-1)).toEqual({ name: 'Dread', feel: 'tense', folder: '', playlist: 'https://music.amazon.com/user-playlists/dread', genres: [] });
    expect(() => cafe.set({ moods: [{ name: 'Odd', feel: 'moody', folder: '', playlist: 'javascript:alert(1)', genres: [] }] })).toThrow(/https/);
    expect(() => cafe.set({ moods: [] })).toThrow(/at least one mood/);
  });

  it('plays only songs inside the folder the writer chose', () => {
    const { cafe } = setup();
    const dir = mkdtempSync(join(tmpdir(), 'cafe-'));
    writeFileSync(join(dir, 'b rain.mp3'), 'x'); writeFileSync(join(dir, 'a dusk.m4a'), 'x'); writeFileSync(join(dir, 'notes.txt'), 'x');
    mkdirSync(join(dir, 'more')); writeFileSync(join(dir, 'more', 'c.ogg'), 'x');
    cafe.set({ moods: [{ name: 'Moody', feel: 'moody', folder: dir, playlist: '', genres: [] }] });
    expect(cafe.tracks('Moody')).toEqual(['a dusk.m4a', 'b rain.mp3', join('more', 'c.ogg')]);
    expect(cafe.file('Moody', 0)).toEqual({ path: join(dir, 'a dusk.m4a'), type: 'audio/mp4' });
    expect(() => cafe.file('Moody', 9)).toThrow();
    expect(() => cafe.tracks('Nope')).toThrow(/no mood called Nope/);
  });

  it('carries a renamed mood to the scenes that use it', () => {
    const { pid, cafe } = setup();
    const c = env.ms.addChapter(pid);
    const sc = env.ms.addScene(c.id as string, { title: 'One', text: 'Rain.' }).id as string;
    env.ms.updateSceneMeta(sc, { cafeMood: 'Moody' });
    cafe.set({ moods: cafe.get().moods.map((m) => (m.name === 'Moody' ? { ...m, name: 'Brooding' } : m)) });
    expect(env.ms.outline(pid)[0]!.scenes[0]!.cafe_mood).toBe('Brooding');
  });

  it('keeps a mood on a scene, and the outline carries it', () => {
    setup();
    const pid = env.brain.createProject('Another').id as string;
    const c = env.ms.addChapter(pid);
    const sc = env.ms.addScene(c.id as string, { title: 'One', text: 'Rain.' }).id as string;
    env.ms.updateSceneMeta(sc, { cafeMood: 'Moody' });
    expect(env.ms.outline(pid)[0]!.scenes[0]!.cafe_mood).toBe('Moody');
    env.ms.updateSceneMeta(sc, { cafeMood: null });
    expect(env.ms.outline(pid)[0]!.scenes[0]!.cafe_mood).toBeNull();
  });

  it('asks the Sounding Board for songs shaped by the music she loves, and leaves out what she has seen', async () => {
    const { pid, ai, cafe, calls } = setup([
      { title: 'Peace Piece', artist: 'Bill Evans', why: 'Quiet — and patient.' },
      { title: 'Blue in Green', artist: 'Miles Davis', why: 'Shadowed.' },
      { title: '', artist: 'Nobody', why: '' },
    ]);
    ai.setKey('k'); ai.configure(pid, { enabled: true });
    cafe.set({ genres: ['Modal Jazz', 'Romantic Piano'] });
    const got = await cafe.suggest(pid, 'Moody', ['Blue in Green by Miles Davis']);
    expect(got).toEqual([{ title: 'Peace Piece', artist: 'Bill Evans', why: 'Quiet, and patient.' }]);
    const sent = String(calls[0]!.messages[0]!.content);
    expect(sent).toContain('Modal Jazz, Romantic Piano');
    expect(sent).toContain('Instrumental recordings only');
    expect(sent).toContain('Blue in Green by Miles Davis');
  });

  it('gives each mood its own genres when she chooses them, and describes A Little of Everything as a mix', async () => {
    const { pid, ai, cafe, calls } = setup([{ title: 'Gymnopédie No. 1', artist: 'Erik Satie', why: 'Calm.' }]);
    ai.setKey('k'); ai.configure(pid, { enabled: true });
    cafe.set({ genres: ['Modal Jazz'], moods: [
      { name: 'Everything', feel: 'mix', folder: '', playlist: '', genres: [] },
      { name: 'Rainy', feel: 'moody', folder: '', playlist: '', genres: ['Neo-Classical'] },
    ] });
    expect(cafe.get().moods.map((m) => m.genres)).toEqual([[], ['Neo-Classical']]);
    await cafe.suggest(pid, 'Rainy');
    const rainy = String(calls[0]!.messages[0]!.content);
    expect(rainy).toContain('Neo-Classical');
    expect(rainy).not.toContain('Modal Jazz');
    await cafe.suggest(pid, 'Everything');
    const mix = String(calls[1]!.messages[0]!.content);
    expect(mix).toContain('a mix, no one feeling');
    expect(mix).toContain('Modal Jazz');
  });

  it('finds a song in each music service, and the genre list is wide and deep', () => {
    expect(findLink('amazon', 'Peace Piece', 'Bill Evans')).toBe('https://music.amazon.com/search/Peace%20Piece%20Bill%20Evans');
    expect(findLink('spotify', 'A', 'B')).toBe('https://open.spotify.com/search/A%20B');
    expect(GENRE_FAMILIES.length).toBeGreaterThanOrEqual(15);
    expect(ALL_GENRES.length).toBeGreaterThan(200);
    expect(new Set(ALL_GENRES).size).toBe(ALL_GENRES.length);
  });
});
