// The Living Mosaic: every piece of the story she has made, in the order she made it.
// A decision set in ink is a piece set in the mosaic; a decision still in pencil rests loose beside it.
// Characters are ruby, scenes sapphire, places emerald, everything else she thinks up amethyst, and a
// finished chapter is gold. Nothing here judges or scores: it only shows what she has brought to life.

import { Store } from './store.js';
import { Manuscript } from './manuscript.js';
import { dayIn } from './progress.js';
import { kindOf, type ProjectKind } from '../kinds.js';

export type PieceKind = 'character' | 'scene' | 'place' | 'idea' | 'chapter';
export interface Piece { id: string; kind: PieceKind; title: string; elementId: string | null; sceneId: string | null; at: string; ink: boolean }

const KIND_OF: Record<string, PieceKind> = {
  character: 'character', relationship: 'character', arc: 'character',
  scene_plan: 'scene', beat: 'scene', event: 'scene',
  location: 'place', place: 'place', settlement: 'place',
};
const DRAFTED = new Set(['first_draft', 'revising', 'revised', 'final']);
// What each piece is called, for a nonfiction book and a publication.
const WORDS_FOR: Partial<Record<ProjectKind, Partial<Record<PieceKind, [string, string]>>>> = {
  nonfiction: { character: ['piece about a person', 'pieces about your people'], scene: ['piece of a section', 'pieces of your sections'] },
  publication: { character: ['piece about a person', 'pieces about your people'], scene: ['piece written', 'pieces written'], chapter: ['issue sent', 'issues sent'] },
};
const WORDS: Record<PieceKind, [string, string]> = {
  character: ['piece about a character', 'pieces about your characters'],
  scene: ['piece of a scene', 'pieces of your scenes'],
  place: ['piece about a place', 'pieces about your places'],
  idea: ['idea', 'ideas'],
  chapter: ['finished chapter', 'finished chapters'],
};

export function mosaicOf(store: Store, ms: Manuscript, projectId: string, opts: { tz?: string; now?: Date } = {}) {
  const db = store.db;
  const pieces: Piece[] = [];
  const kind = (() => { try { return kindOf(JSON.parse((db.prepare('SELECT profile_json FROM projects WHERE id=?').get(projectId) as { profile_json: string }).profile_json)); } catch { return 'novel' as const; } })();
  const st = db.prepare(
    `SELECT s.id, s.status, s.made_at, e.kind, e.title, e.id AS eid FROM statements s JOIN elements e ON e.id = s.element_id
     WHERE e.project_id = ? AND e.deleted_at IS NULL AND s.deleted_at IS NULL AND s.superseded_by_id IS NULL
       AND s.status IN ('established','developing','proposed') ORDER BY s.made_at, s.id`,
  ).all(projectId) as { id: string; status: string; made_at: string; kind: string; title: string; eid: string }[];
  for (const r of st) pieces.push({ id: r.id, kind: KIND_OF[r.kind] ?? 'idea', title: r.title, elementId: r.eid, sceneId: null, at: r.made_at, ink: r.status === 'established' });
  // A scene idea is a piece too: set when it is becoming a scene, resting loose while she is still deciding.
  const ideas = db.prepare(`SELECT id, title, state, created_at FROM elements WHERE project_id = ? AND kind = 'scene_idea' AND deleted_at IS NULL AND state != 'set_aside'`).all(projectId) as { id: string; title: string; state: string; created_at: string }[];
  for (const i of ideas) pieces.push({ id: `idea:${i.id}`, kind: 'scene', title: i.title, elementId: i.id, sceneId: null, at: i.created_at, ink: i.state === 'becoming' });
  // A scene with words on the page is a piece of the book itself.
  const scenes = db.prepare(
    `SELECT s.id, s.title, s.status, s.word_count, s.created_at, s.updated_at, s.chapter_id, c.title AS ctitle FROM scenes s JOIN chapters c ON c.id = s.chapter_id
     WHERE s.project_id = ? AND s.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY s.created_at`,
  ).all(projectId) as { id: string; title: string; status: string; word_count: number; created_at: string; updated_at: string; chapter_id: string; ctitle: string }[];
  for (const s of scenes) if (s.word_count > 0) pieces.push({ id: `scene:${s.id}`, kind: 'scene', title: s.title, elementId: null, sceneId: s.id, at: s.created_at, ink: true });
  const byCh = new Map<string, typeof scenes>();
  for (const s of scenes) byCh.set(s.chapter_id, [...(byCh.get(s.chapter_id) ?? []), s]);
  if (kind === 'publication') {
    // A publication's gold piece is an issue that has gone out: its card says Sent.
    const sent = db.prepare("SELECT unit_id, data_json, updated_at FROM press WHERE project_id=? AND list_key='issue' AND deleted_at IS NULL").all(projectId) as { unit_id: string; data_json: string; updated_at: string }[];
    for (const r of sent) {
      let st = ''; try { st = (JSON.parse(r.data_json) as { status?: string }).status ?? ''; } catch { /* skip */ }
      const ss = byCh.get(r.unit_id);
      if (st === 'sent' && ss?.length) pieces.push({ id: `chapter:${r.unit_id}`, kind: 'chapter', title: ss[0]!.ctitle, elementId: null, sceneId: ss[0]!.id, at: r.updated_at, ink: true });
    }
  } else {
    // A chapter whose every scene is drafted is finished: a gold piece.
    for (const [cid, ss] of byCh) if (ss.length && ss.every((s) => DRAFTED.has(s.status))) {
      pieces.push({ id: `chapter:${cid}`, kind: 'chapter', title: ss[0]!.ctitle, elementId: null, sceneId: ss[0]!.id, at: ss.map((s) => s.updated_at).sort().at(-1)!, ink: true });
    }
  }
  pieces.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1));

  const today = dayIn(opts.tz, opts.now ?? new Date());
  const grew: Record<PieceKind, number> = { character: 0, scene: 0, place: 0, idea: 0, chapter: 0 };
  for (const p of pieces) if (dayIn(opts.tz, new Date(p.at)) === today) grew[p.kind]++;
  const word = (k: PieceKind) => WORDS_FOR[kind]?.[k] ?? WORDS[k];
  const parts = (Object.keys(grew) as PieceKind[]).filter((k) => grew[k] > 0).map((k) => `${grew[k]} ${word(k)[grew[k] === 1 ? 0 : 1]}`);
  const list = parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  const grewToday = parts.length ? { count: Object.values(grew).reduce((a, b) => a + b, 0), sentence: `You added ${list}.` } : null;

  return {
    pieces,
    ink: pieces.filter((p) => p.ink).length,
    pencil: pieces.filter((p) => !p.ink).length,
    words: ms.totalWords(projectId),
    grewToday,
  };
}
