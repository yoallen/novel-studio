// Grow Your Story: Randy Ingermanson's Snowflake Method as its own way in, taught in our own words.
// Each step is real writing about the story, and what she writes lands where it belongs: the Story World,
// the characters, the scene ideas and cards. Everything comes in pencil until she inks it, and she can go
// back to any step at any time.

import { Brain } from './brain.js';
import { Continuity } from './continuity.js';
import { Setup } from './setup.js';
import { ValidationError } from './store.js';

const CHAR_FIELDS = ['storyline', 'goal', 'ambition', 'conflict', 'epiphany', 'their_story'] as const;
const WORLD_FIELDS = ['logline', 'paragraph', 'synopsis_page', 'synopsis_long'] as const;

export class Grow {
  constructor(private brain: Brain, private continuity: Continuity, private setup: Setup) {}

  private val(elementId: string, field: string) {
    const v = this.brain.field(elementId, field); const x = v.current ?? v.latest;
    return { text: typeof x?.value === 'string' ? x.value : '', decided: x?.status === 'established' };
  }

  state(projectId: string) {
    const world = this.continuity.storyWorld(projectId);
    const w = Object.fromEntries(WORLD_FIELDS.map((f) => [f, world ? this.val(world.id as string, f) : { text: '', decided: false }]));
    const characters = this.brain.elements(projectId, { kind: 'character' }).map((c) => ({ id: c.id as string, title: c.title as string, ...Object.fromEntries(CHAR_FIELDS.map((f) => [f, this.val(c.id as string, f)])) }));
    const cards = this.brain.elements(projectId, { kind: 'scene_plan' }).map((c) => ({ id: c.id as string, title: c.title as string, purpose: this.val(c.id as string, 'purpose') }));
    const ideas = this.brain.elements(projectId, { kind: 'scene_idea' }).length;
    return { world: w, characters, cards, ideas };
  }

  /** Write one step's words where they belong. A decided answer stays decided; the earlier wording stays in history. */
  write(projectId: string, target: { world?: (typeof WORLD_FIELDS)[number]; elementId?: string; field?: string }, text: string) {
    const value = text.trim();
    if (target.world) {
      if (!WORLD_FIELDS.includes(target.world)) throw new ValidationError('That is not a step of Grow Your Story.');
      if (target.world === 'logline' || target.world === 'paragraph') { this.setup.writeHeart(projectId, target.world, value); return; }
      const world = this.continuity.storyWorld(projectId, true)!;
      return this.writeField(world.id as string, target.world, value);
    }
    if (!target.elementId || !target.field) throw new ValidationError('Choose where these words go.');
    const el = this.brain.element(target.elementId, projectId);
    const ok = el.kind === 'character' ? (CHAR_FIELDS as readonly string[]).includes(target.field) : el.kind === 'scene_plan' && target.field === 'purpose';
    if (!ok) throw new ValidationError('That is not a step of Grow Your Story.');
    return this.writeField(target.elementId, target.field, value);
  }

  private writeField(elementId: string, field: string, value: string) {
    if (!value) return;
    const v = this.brain.field(elementId, field); const cur = v.current ?? v.latest;
    if (cur && cur.value === value) return;
    this.brain.addStatement({ elementId, field, value, status: cur?.status === 'established' ? 'established' : 'developing', speaker: { kind: 'author' }, supersedes: cur ? (cur.id as string) : null });
  }
}
