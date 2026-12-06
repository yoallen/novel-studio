// The Pitch Kit: the logline, the synopsis and the blurb, the words that sell the book. She writes them; the
// program keeps them in step, pointing out what has changed in the story since each was written. It never
// writes them for her. Each lives in the Story World, so the same words show there and here.

import { Store, Row, ValidationError } from './store.js';
import { Brain } from './brain.js';
import { Continuity } from './continuity.js';
import { Setup } from './setup.js';
import { KIND_LABELS } from './templates.js';
import { tokenize } from './revise.js';

export const PIECES = [
  { key: 'logline', field: 'logline', name: 'The Logline', also: 'The One Sentence', min: 20, max: 50, teach: 'Your whole book in one sentence: who, what they want, what stands in the way, and what makes it different. Agents read it first; readers hear it when a friend recommends the book.' },
  { key: 'synopsis', field: 'synopsis_page', name: 'The Synopsis', also: 'The One-Page Synopsis', min: 400, max: 1000, teach: 'The whole story told plainly, ending included, in the present tense. An agent or editor reads it to see that the book holds together from first page to last.' },
  { key: 'blurb', field: 'blurb', name: 'The Blurb', also: 'The Blurb', min: 120, max: 250, teach: 'The back cover: the hook, the trouble, what is at stake and a question that makes a reader open the book. Never the ending.' },
] as const;
export type PieceKey = (typeof PIECES)[number]['key'];

export class PitchKit {
  constructor(private store: Store, private brain: Brain, private continuity: Continuity, private setup: Setup) {}

  get(projectId: string) {
    const p = this.brain.project(projectId);
    const checked = ((p.profile.pitch_checked ?? {}) as Record<string, string>);
    const world = this.continuity.storyWorld(projectId);
    return {
      pieces: PIECES.map((x) => {
        const v = world ? this.brain.field(world.id as string, x.field) : null;
        const cur = v?.current ?? v?.latest ?? null;
        const text = typeof cur?.value === 'string' ? cur.value : '';
        const madeAt = (cur?.made_at as string | undefined) ?? null;
        const since = [madeAt, checked[x.key]].filter(Boolean).sort().at(-1) ?? null;
        return { key: x.key, name: x.name, also: x.also, teach: x.teach, min: x.min, max: x.max, text, status: (cur?.status as string | undefined) ?? null, madeAt, checkedAt: checked[x.key] ?? null,
          words: tokenize(text).length, sentences: text.trim() ? text.split(/(?<=[.!?])\s+(?=[“"A-Z])/).filter((s) => s.trim()).length : 0,
          changes: text.trim() && since ? this.changesSince(projectId, since, text) : null };
      }),
    };
  }

  /** Write one piece in her words. The Logline is the Story World's One Sentence, so both stay the same words. */
  write(projectId: string, key: PieceKey, text: string) {
    const piece = PIECES.find((x) => x.key === key);
    if (!piece) throw new ValidationError('That is not part of the Pitch Kit.');
    const value = text.trim();
    if (key === 'logline') { if (value) this.setup.writeHeart(projectId, 'logline', value); return this.get(projectId); }
    const world = this.continuity.storyWorld(projectId, true) as Row;
    const v = this.brain.field(world.id as string, piece.field);
    const cur = v.current ?? v.latest;
    if (value && (!cur || cur.value !== value)) this.brain.addStatement({ elementId: world.id as string, field: piece.field, value, status: cur?.status === 'established' ? 'established' : 'developing', speaker: { kind: 'author' }, supersedes: cur ? (cur.id as string) : null });
    return this.get(projectId);
  }

  /** She has read it against the story and it still holds: what changed before now stops being pointed out. */
  checked(projectId: string, key: PieceKey) {
    const p = this.brain.project(projectId);
    const pitch_checked = { ...((p.profile.pitch_checked ?? {}) as Record<string, string>), [key]: new Date().toISOString() };
    this.brain.updateProject(projectId, { profile: { ...p.profile, pitch_checked } }, undefined, undefined, 'Pitch Kit: checked against the story');
    return this.get(projectId);
  }

  /** What has changed in the story since a piece was written: decisions inked, records and chapters added,
   *  and names in the piece whose records are gone. */
  changesSince(projectId: string, since: string, text: string) {
    const label = this.brain.fieldLabeler(projectId);
    const KINDS = ['character', 'storyline', 'event', 'relationship', 'storyworld', 'set_piece', 'clue'];
    const decided = (this.store.db.prepare(
      `SELECT s.field, s.made_at, e.id, e.title, e.kind FROM statements s JOIN elements e ON e.id=s.element_id
       WHERE s.project_id=? AND s.status='established' AND s.superseded_by_id IS NULL AND s.deleted_at IS NULL AND e.deleted_at IS NULL
         AND s.made_at > ? AND e.kind IN (${KINDS.map(() => '?').join(',')}) AND s.field NOT IN ('logline','synopsis_page','blurb') ORDER BY s.made_at DESC LIMIT 12`,
    ).all(projectId, since, ...KINDS) as Row[]).map((r) => ({ id: r.id as string, title: r.title as string, field: label(r.kind as string, r.field as string), when: r.made_at as string }));
    const added = (this.store.db.prepare(
      `SELECT id, title, kind FROM elements WHERE project_id=? AND deleted_at IS NULL AND created_at > ? AND kind IN ('character','storyline','set_piece') ORDER BY created_at LIMIT 12`,
    ).all(projectId, since) as Row[]).map((r) => ({ id: r.id as string, title: r.title as string, kind: (KIND_LABELS[r.kind as string]?.label ?? String(r.kind)).toLowerCase() }));
    const chapters = (this.store.db.prepare('SELECT COUNT(*) AS n FROM chapters WHERE project_id=? AND deleted_at IS NULL AND created_at > ?').get(projectId, since) as { n: number }).n;
    const gone = (this.store.db.prepare("SELECT title FROM elements WHERE project_id=? AND deleted_at IS NOT NULL AND deleted_at > ? AND kind IN ('character','location','storyline','set_piece')").all(projectId, since) as Row[])
      .map((r) => String(r.title)).filter((t) => t.length > 2 && new RegExp(`(?<![\\p{L}])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(text));
    const count = decided.length + added.length + (chapters ? 1 : 0) + gone.length;
    return { count, decided, added, chapters, gone };
  }
}
