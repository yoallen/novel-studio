// The Archetypes page: each character seen through the three lenses, an arc question from the Enneagram, and
// questions for characters who meet, from what each wants and fears.

import { Store, Row } from './store.js';
import { Brain } from './brain.js';
import { readArchetype, readEnneagram, readRoles, arcQuestion, pairQuestions, type CastMember } from './archetypes.js';

export class CastLens {
  constructor(private store: Store, private brain: Brain) {}

  private values(elementId: string, field: string): string[] {
    const v = this.brain.field(elementId, field);
    const list = [...v.currentAll, ...v.possibilities] as { value: unknown }[]; // decided first, then pencil
    return list.map((x) => (typeof x.value === 'string' ? x.value : '')).filter(Boolean);
  }

  read(projectId: string) {
    this.brain.project(projectId);
    const people = this.brain.elements(projectId, { kind: 'character' });
    const cast: (CastMember & { set: boolean })[] = people.map((e) => {
      const id = e.id as string;
      const arch = this.values(id, 'archetype')[0] ?? '';
      const enn = this.values(id, 'enneagram')[0] ?? '';
      const c: CastMember = { id, title: e.title as string, roles: readRoles(this.values(id, 'story_roles')), archetype: arch ? readArchetype(arch) : null, enneagram: enn ? readEnneagram(enn) : null };
      return { ...c, set: !!(c.roles.length || c.archetype || c.enneagram) };
    });
    const set = cast.filter((c) => c.set);
    // Pairs who share a scene or a connection come first; then everyone else with a lens set.
    const linked = new Set((this.store.db.prepare('SELECT from_id, to_id FROM links WHERE project_id=? AND deleted_at IS NULL').all(projectId) as Row[]).map((l) => [l.from_id, l.to_id].sort().join('|')));
    const pairs: { a: string; b: string; aTitle: string; bTitle: string; linked: boolean; questions: string[] }[] = [];
    for (let i = 0; i < set.length; i++) for (let j = 0; j < set.length; j++) {
      if (i === j) continue;
      const a = set[i]!, b = set[j]!;
      const qs = pairQuestions(a, b);
      if (!qs.length) continue;
      const key = [a.id, b.id].sort().join('|');
      const existing = pairs.find((p) => [p.a, p.b].sort().join('|') === key);
      if (existing) { existing.questions.push(...qs); continue; }
      pairs.push({ a: a.id, b: b.id, aTitle: a.title, bTitle: b.title, linked: linked.has(key), questions: qs });
    }
    pairs.sort((x, y) => Number(y.linked) - Number(x.linked) || x.aTitle.localeCompare(y.aTitle));
    return {
      cast: cast.map((c) => ({ id: c.id, title: c.title, roles: c.roles, archetype: c.archetype, enneagram: c.enneagram, arc: arcQuestion(c), set: c.set })),
      pairs: pairs.slice(0, 40),
      missingRoles: ['Hero', 'Mentor', 'Shadow', 'Ally'].filter((r) => !cast.some((c) => c.roles.includes(r))),
    };
  }
}
