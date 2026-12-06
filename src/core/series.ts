// Series Memory: books on her shelf that belong to one series, and what the books before this one know, so the
// next book starts knowing the last: its people and places, and the threads it left open for later.

import { Store, Row, ValidationError } from './store.js';
import { Brain } from './brain.js';
import { Continuity } from './continuity.js';

export interface SeriesPlace { name: string; number: number | null }
/** A record planted in one book to pay off in a later one (a clue, a secret, an object, a question). */
interface Planted { for_book: string; note: string; at: string }
interface PaidOff { project_id: string; title: string; at: string }
const attrsOf = (e: Row) => { try { return JSON.parse((e.attrs_json as string) ?? '{}') as Record<string, unknown>; } catch { return {}; } };
const PLANT_KINDS = ['clue', 'secret', 'object', 'question', 'idea', 'character', 'location', 'storyline', 'event', 'scene_plan'];
const KINDS = [['character', 'People'], ['location', 'Places'], ['storyline', 'Storylines'], ['clue', 'Clues'], ['secret', 'Secrets'], ['object', 'Objects']] as const;

export class SeriesMemory {
  constructor(private store: Store, private brain: Brain, private continuity: Continuity) {}

  private seriesOf(profile: Record<string, unknown>): SeriesPlace | null {
    const s = profile.series as SeriesPlace | undefined;
    return s && typeof s.name === 'string' && s.name.trim() ? { name: s.name.trim(), number: typeof s.number === 'number' ? s.number : null } : null;
  }

  /** Name the series this book belongs to, and its place in it. An empty name takes it out of a series. */
  set(projectId: string, place: { name: string; number: number | null }) {
    const p = this.brain.project(projectId);
    const name = place.name.trim().slice(0, 120);
    if (place.number !== null && (!Number.isInteger(place.number) || place.number < 1 || place.number > 99)) throw new ValidationError('A book’s number in its series is a whole number from 1 to 99.');
    this.brain.updateProject(projectId, { profile: { ...p.profile, series: name ? { name, number: place.number } : null } }, undefined, undefined, name ? `In the series ${name}` : 'Taken out of its series');
    return this.memory(projectId);
  }

  /** Plant a record in this book to pay off in a later one; null takes the plant away. */
  plant(elementId: string, plan: { forBook: string; note: string } | null) {
    const e = this.brain.element(elementId);
    if (!PLANT_KINDS.includes(String(e.kind))) throw new ValidationError('Plant a clue, a secret, an object, a question, a person, a place, a storyline, an event or a scene card.');
    const value: Planted | null = plan ? { for_book: plan.forBook.trim().slice(0, 120), note: plan.note.trim().slice(0, 600), at: new Date().toISOString() } : null;
    this.brain.updateElement(elementId, { attrs: { planted_later: value } });
    return this.memory(e.project_id as string);
  }

  /** In a later book: mark a plant from an earlier book as paid off here (or not). */
  payOff(projectId: string, elementId: string, paid: boolean) {
    const e = this.brain.element(elementId);
    const here = this.brain.project(projectId);
    if (e.project_id === projectId) throw new ValidationError('A plant pays off in a later book, not the one it was planted in.');
    if (!attrsOf(e).planted_later) throw new ValidationError('That record was not planted for a later book.');
    const value: PaidOff | null = paid ? { project_id: projectId, title: here.title as string, at: new Date().toISOString() } : null;
    this.brain.updateElement(elementId, { attrs: { paid_off: value } });
    return this.memory(projectId);
  }

  private plantsIn(bookId: string, readerId: string) {
    return this.brain.elements(bookId).filter((e) => !!attrsOf(e).planted_later).map((e) => {
      const a = attrsOf(e); const pl = a.planted_later as Planted; const po = (a.paid_off as PaidOff | null) ?? null;
      return { id: e.id as string, kind: e.kind as string, title: e.title as string, forBook: pl.for_book, note: pl.note, paidHere: po?.project_id === readerId, paidIn: po && po.project_id !== readerId ? po.title : null };
    });
  }

  memory(projectId: string) {
    const p = this.brain.project(projectId);
    const here = this.seriesOf(p.profile);
    const names = [...new Set(this.brain.listProjects().map((x) => this.seriesOf(x.profile)?.name).filter((n): n is string => !!n))].sort();
    const plantedHere = this.plantsIn(projectId, '');
    if (!here) return { series: null, names, books: [], before: [], plantedHere };
    const books = this.brain.listProjects().filter((x) => this.seriesOf(x.profile)?.name.toLowerCase() === here.name.toLowerCase())
      .map((x) => ({ id: x.id as string, title: x.title as string, number: this.seriesOf(x.profile)!.number, isThis: x.id === projectId }))
      .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.title.localeCompare(b.title));
    const mine = books.find((b) => b.isThis)!;
    // The books before this one: by number when both have one, otherwise every other book in the series.
    const earlier = books.filter((b) => !b.isThis && (mine.number == null || b.number == null || b.number < mine.number));
    const hereTitles = new Map<string, Set<string>>();
    for (const [k] of KINDS) hereTitles.set(k, new Set(this.brain.elements(projectId, { kind: k }).map((e) => String(e.title).trim().toLowerCase())));
    const decided = this.store.db.prepare("SELECT COUNT(*) AS n FROM statements WHERE element_id=? AND status='established' AND superseded_by_id IS NULL AND deleted_at IS NULL");
    const before = earlier.map((b) => {
      const groups = KINDS.map(([kind, name]) => ({
        kind, name,
        records: this.brain.elements(b.id, { kind }).map((e) => ({ id: e.id as string, title: e.title as string, decided: (decided.get(e.id) as { n: number }).n, here: hereTitles.get(kind)!.has(String(e.title).trim().toLowerCase()) })),
      })).filter((g) => g.records.length);
      // Threads the book left open: promises not kept and questions still open, for this book to pick up or settle.
      const holes = this.continuity.holes(b.id);
      const promises = holes.groups.filter((g) => g.name === 'Promises Not Kept').flatMap((g) => g.items.map((i) => ({ text: i.question, kind: i.kind })));
      const questions = (this.store.db.prepare("SELECT title FROM elements WHERE project_id=? AND kind='question' AND state='open' AND deleted_at IS NULL ORDER BY created_at").all(b.id) as Row[]).map((r) => String(r.title));
      return { book: b, groups, planted: this.plantsIn(b.id, projectId), threads: [...promises, ...questions.map((q) => ({ text: q, kind: 'A Question Still Open' }))] };
    });
    return { series: here, names, books, before, plantedHere };
  }
}
