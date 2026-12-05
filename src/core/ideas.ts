// Scene Ideas: as many as she wants, before they are plans. Each carries its plan: Becoming a Scene,
// Brainstorming, Undecided or Set Aside. An idea becomes a scene card when she is ready, and the card
// remembers the idea it grew from. A card made any other way grows from an idea of its own words.

import { Store, ValidationError } from './store.js';
import { Brain } from './brain.js';

export const PURPOSES: [string, string][] = [['becoming', 'Becoming a Scene'], ['brainstorming', 'Brainstorming'], ['undecided', 'Undecided'], ['set_aside', 'Set Aside']];
const attrs = (e: any) => { try { return JSON.parse(String(e.attrs_json ?? '{}')); } catch { return {}; } };

export class SceneIdeas {
  constructor(private store: Store, private brain: Brain) {}

  /** Every idea, newest first, with the card it became (if any). Cards with no idea first get one made from their own words. */
  list(projectId: string) {
    const cards = this.brain.elements(projectId, { kind: 'scene_plan' });
    for (const c of cards) if (!attrs(c).fromIdea) {
      const idea = this.brain.createElement(projectId, { kind: 'scene_idea', title: c.title as string, state: 'becoming' });
      this.brain.updateElement(c.id as string, { attrs: { ...attrs(c), fromIdea: idea.id } });
    }
    const byIdea = new Map<string, any>();
    for (const c of this.brain.elements(projectId, { kind: 'scene_plan' })) byIdea.set(attrs(c).fromIdea, c);
    return this.brain.elements(projectId, { kind: 'scene_idea' })
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((e) => ({ id: e.id as string, title: e.title as string, body: e.body as string, purpose: (e.state as string) || 'undecided', created_at: e.created_at as string, version: e.version as number, card: byIdea.has(e.id as string) ? { id: byIdea.get(e.id as string).id as string, title: byIdea.get(e.id as string).title as string } : null }));
  }

  add(projectId: string, text: string, purpose = 'undecided') {
    const t = text.trim();
    if (!t) throw new ValidationError('Write the idea first, even one line.');
    const title = t.split(/\n/)[0]!.slice(0, 90).trim();
    return this.brain.createElement(projectId, { kind: 'scene_idea', title, body: t, state: purpose });
  }

  /** The idea becomes a scene card: the card keeps the idea's words and remembers where it grew from. */
  toCard(ideaId: string) {
    const idea = this.brain.element(ideaId);
    if (idea.kind !== 'scene_idea') throw new ValidationError('Only a scene idea can become a scene card.');
    const pid = idea.project_id as string;
    const existing = this.brain.elements(pid, { kind: 'scene_plan' }).find((c) => attrs(c).fromIdea === ideaId);
    if (existing) return existing;
    const card = this.brain.createElement(pid, { kind: 'scene_plan', title: idea.title as string, attrs: { fromIdea: ideaId } });
    if (String(idea.body ?? '').trim()) this.brain.addStatement({ elementId: card.id as string, field: 'idea', value: String(idea.body).trim(), status: 'developing', speaker: { kind: 'author' } });
    if (idea.state !== 'becoming') this.brain.updateElement(ideaId, { state: 'becoming' });
    return card;
  }
}
