// Story architecture: beat sheets as lenses (never forced), placement computed for any length under
// either of her two placement models, and scenes placed on beats with candidate placements that wait
// for her. Requirements: R-C-001 to R-C-025.

import { Store, Row, ValidationError, NotFoundError } from './store.js';
import { Brain } from './brain.js';
import { Manuscript } from './manuscript.js';
import { settingsOf } from './settings.js';
import sheet from './data/save-the-cat-yolanda.json' with { type: 'json' };
import brody from './data/brody-beats.json' with { type: 'json' };
import depth from './data/beat-depth.json' with { type: 'json' };
import { SAVE_THE_CAT_MOMENTS, StructBeat, OTHER_STRUCTURES as BUILT_IN } from './structures.js';
import { structureRegistry } from './methods.js';

type Registry = ReturnType<typeof structureRegistry>;

export interface BeatDef {
  key: string; number: number | null; name: string; aka?: string[]; group: 'thesis' | 'antithesis' | 'synthesis';
  act: 'I' | 'IIA' | 'IIB' | 'III'; kind: 'point' | 'span'; parent?: string;
  sceneType?: string; description?: string; example?: string; window?: string; test?: string;
  /** The published work her sheet's example is drawn from, so it is credited and never read as her book. */
  exampleFrom?: { title: string; author: string };
  boardFields?: { field: string; label: string; options?: string[] }[];
  /** Jessica Brody's ideas about this beat, from Save the Cat! Writes a Novel, written in this program's own words. */
  brody?: BrodyBeat;
  depth?: BeatDepth;
}

/** Brody's teaching for one beat: its size (single-scene or multi-scene), where it goes, what it does, the
 *  moves she teaches and her self-check questions. Sizes and ranges are hers; the wording is ours. */
/** Deeper teaching for a beat: what kind of beat it is, where the sources differ, how it fails, its common shapes
 *  with Gull Point examples, the threads under it, and whose beat it is with more than one viewpoint. */
export interface BeatDepth { kind: 'moment' | 'section' | 'snapshot' | 'thread'; pov: 'frame' | 'shared' | 'choice' | 'carried'; screenplay: string; rules?: string[]; fails: string; threads: string; forms?: { title: string; items: { name: string; what: string; example: string; alt?: boolean }[] } }
const DEPTH = depth as unknown as { source: string; kinds: Record<string, { name: string; what: string }>; threads: string; pov: Record<string, string>; beats: Record<string, BeatDepth> };
export const DEPTH_SOURCE = DEPTH.source, DEPTH_KINDS = DEPTH.kinds, DEPTH_THREADS = DEPTH.threads, DEPTH_POV = DEPTH.pov;
export interface BrodyBeat { size?: 'single' | 'multi'; goes: string; range?: [number, number]; does: string; teach: string[]; checklist: string[] }
const BRODY = brody as unknown as { source: string; sizes: Record<'single' | 'multi', string>; pattern: string; beats: Record<string, BrodyBeat> };
export const BRODY_SOURCE = BRODY.source, BRODY_SIZES = BRODY.sizes, BRODY_PATTERN = BRODY.pattern;
/** Where a single-scene beat's extra scenes most likely belong: the reaction beat around it. */
const SPILL: Record<string, string> = { opening_image: 'Setup', theme_stated: 'Setup', catalyst: 'Debate', break_into_two: 'Fun and Games', b_story: 'Fun and Games', midpoint: 'Bad Guys Close In', all_is_lost: 'Dark Night of the Soul', break_into_three: 'Finale', final_image: 'Finale' };
/** Her sheet keeps some places as fractions (0.5); show them as the percent she means. */
const asWhere = (w?: string) => (w && /^0?\.\d+$/.test(w.trim()) ? `${Math.round(Number(w) * 100)}%.` : w);

const RAW = sheet as unknown as { groups: Record<string, { name: string; description: string }>; beats: { source_name: string; description: string; where: string; scene_type: string; group: string }[]; examples: Record<string, string> };
/** Works her sheet's examples come from. Her example text is never changed; only its source is named. */
const EXAMPLE_CREDITS: Record<string, { title: string; author: string }> = {
  '1. Opening Image': { title: 'The Shining', author: 'Stephen King' },
};
const fromSheet = (prefix: string) => RAW.beats.find((b) => b.source_name.startsWith(prefix));

const B = (key: string, number: number | null, name: string, sheetName: string, act: BeatDef['act'], kind: BeatDef['kind'], extra: Partial<BeatDef> = {}): BeatDef => {
  const row = fromSheet(sheetName);
  return { key, number, name, act, kind, group: (row?.group ?? 'thesis') as BeatDef['group'], sceneType: row?.scene_type || undefined, description: row?.description, window: asWhere(row?.where), brody: BRODY.beats[key], depth: DEPTH.beats[key], example: RAW.examples[row?.source_name ?? ''] ?? undefined, exampleFrom: EXAMPLE_CREDITS[row?.source_name ?? ''], ...extra };
};

/** Save the Cat as she uses it: her fifteen beats, her descriptions, her worlds, her sub-beats and board fields. */
export const SAVE_THE_CAT: BeatDef[] = [
  B('opening_image', 1, 'Opening Image', '1. Opening', 'I', 'point', { test: 'If nothing in the opening can be turned over later, it is not yet doing its job.' }),
  B('theme_stated', 2, 'Theme Stated', '2. Theme', 'I', 'point', { test: 'Theme Stated is never spoken by the hero.', boardFields: [{ field: 'theme_line', label: 'The Line That States the Theme' }] }),
  B('setup', 3, 'Setup', '3. Set-up', 'I', 'span', { boardFields: [{ field: 'home', label: 'Home' }, { field: 'work', label: 'Work' }, { field: 'play', label: 'Play' }, { field: 'things_to_fix', label: 'Six Things That Need Fixing' }] }),
  B('stasis_death', null, 'Stasis = Death', 'Stasis', 'I', 'point', { parent: 'setup' }),
  B('catalyst', 4, 'Catalyst', '4. Catalyst', 'I', 'point', { test: 'Could the character reasonably return to normal the next day? If so, it is not yet the Catalyst.' }),
  B('debate', 5, 'Debate', '5. Debate', 'I', 'span', { boardFields: [{ field: 'debate_question', label: 'The Debate Question' }] }),
  B('break_into_two', 6, 'Break into Two', '6. Break into Two', 'IIA', 'point', { test: 'It changes the situation, not just the mind, and the hero chooses it.', boardFields: [{ field: 'want', label: "The Hero's WANT" }] }),
  B('b_story', 7, 'B Story', '7. B Story', 'IIA', 'point'),
  B('fun_and_games', 8, 'Fun and Games', '8. Fun and Games', 'IIA', 'span'),
  B('midpoint', 9, 'Midpoint', '9. Midpoint', 'IIB', 'point', { test: 'The Midpoint must turn the direction, not merely be the biggest event.', boardFields: [{ field: 'polarity', label: 'False Victory or False Defeat', options: ['False victory', 'False defeat'] }] }),
  B('bad_guys_close_in', 10, 'Bad Guys Close In', '10. Bad Guys', 'IIB', 'span'),
  B('all_is_lost', 11, 'All Is Lost', '11. All Is Lost', 'IIB', 'point', { test: 'All Is Lost is caused by the hero\'s own efforts, and the death is internal.', boardFields: [{ field: 'polarity', label: 'False Victory or False Defeat', options: ['False victory', 'False defeat'] }, { field: 'whiff_of_death', label: 'Whiff of Death' }] }),
  B('dark_night', 12, 'Dark Night of the Soul', '12. Dark Night', 'IIB', 'span', { test: 'One still beat: neither skipped nor wallowed in.' }),
  B('break_into_three', 13, 'Break into Three', '13. Break into Three', 'III', 'point', { test: 'The hero acts on the truth.', boardFields: [{ field: 'need', label: "The Hero's NEED" }] }),
  B('finale', 14, 'Finale', '14. Finale', 'III', 'span'),
  B('gathering_team', null, 'Gathering the Team', '14. Finale', 'III', 'point', { parent: 'finale', description: "The hero gathers what the plan needs: allies, tools, courage, and sometimes an apology. Friends are won back and the plan is made. In Jessica Brody's five-point Finale this is the first step.", window: 'The opening of the Finale', sceneType: 'Single Scene or Single Chapter' }),
  B('storming_castle', null, 'Storming the Castle', '14. Finale', 'III', 'point', { parent: 'finale', description: 'The plan goes into action. The hero and the team move against the problem, and for a while it seems to be working.', window: 'Early in the Finale', sceneType: 'Single Scene or Single Chapter' }),
  B('hightower_surprise', null, 'Hightower Surprise', '14. Finale', 'III', 'point', { parent: 'finale', description: 'The twist: the plan fails, or the enemy was ready, or the ground shifts. Whatever the hero counted on is gone. This surprise is what forces the change the whole book has been building toward.', window: 'The middle of the Finale', sceneType: 'Single Scene or Single Chapter' }),
  B('dig_deep_down', null, 'Dig Deep Down', '14. Finale', 'III', 'point', { parent: 'finale', description: 'With the plan gone, the hero has only what is inside. Here the hero finally acts on the truth, the Need, instead of the old Lie. This is the moment the arc pays off.', window: 'Late in the Finale', sceneType: 'Single Scene or Single Chapter' }),
  B('new_plan', null, 'Executing the New Plan', '14. Finale', 'III', 'point', { parent: 'finale', description: 'The hero acts as the changed person, wins (or chooses a meaningful loss), and the world shows the difference.', window: 'The close of the Finale', sceneType: 'Single Scene or Single Chapter' }),
  B('final_image', 15, 'Final Image', '15. Final Image', 'III', 'point', { boardFields: [{ field: 'final_change', label: 'Hero Is Changed, or Rejects Change', options: ['Hero is changed', 'Hero rejects change'] }] }),
];
// Her XL-A puts Break into Three in Synthesis; her XL-B puts it in Antithesis. XL-A is the default, and membership is editable.
for (const b of SAVE_THE_CAT) if (b.key === 'break_into_three') b.group = 'synthesis';

export const WORLDS = RAW.groups;

/** Pairs she uses: Opening/Final Image mirror; Midpoint/All Is Lost inverse; WANT at BI2 vs NEED at BI3. */
export const PAIRS = [
  { a: 'opening_image', b: 'final_image', rule: 'mirror' },
  { a: 'midpoint', b: 'all_is_lost', rule: 'inverse' },
  { a: 'break_into_two', b: 'break_into_three', rule: 'want_need' },
];

/** Placement profiles as fractions of the book: [start, end]. Points have start = end. */
export interface Profile { key: string; name: string; source: string; at: Record<string, [number, number]>; windows?: Record<string, { max: number; text: string }> }

export const PROFILES: Profile[] = [
  {
    key: 'brody', name: 'Novel Percentages (Brody)', source: 'Jessica Brody, Save the Cat! Writes a Novel: where each beat falls in a novel',
    at: {
      opening_image: [0, 0.01], theme_stated: [0.05, 0.05], setup: [0.01, 0.10], stasis_death: [0.095, 0.095], catalyst: [0.10, 0.10], debate: [0.10, 0.20],
      break_into_two: [0.20, 0.20], b_story: [0.22, 0.22], fun_and_games: [0.20, 0.50], midpoint: [0.50, 0.50], bad_guys_close_in: [0.50, 0.75],
      all_is_lost: [0.75, 0.75], dark_night: [0.75, 0.80], break_into_three: [0.80, 0.80], finale: [0.80, 0.99], final_image: [0.99, 1.0],
    },
    windows: {
      theme_stated: { max: 0.10, text: 'Or somewhere within the first 10% of the novel.' },
      catalyst: { max: 0.10, text: '10% or earlier.' },
      break_into_two: { max: 0.25, text: 'Within the first quarter of the novel.' },
      b_story: { max: 0.25, text: 'Within the first 25% of the novel.' },
    },
  },
  {
    key: 'snyder', name: 'Screenplay Proportions (Snyder, 110 Pages Scaled)', source: 'Blake Snyder, Save the Cat!: the screenplay page numbers, scaled to a book',
    at: Object.fromEntries(Object.entries({
      opening_image: [0, 1], theme_stated: [5, 5], setup: [1, 10], stasis_death: [11, 11], catalyst: [12, 12], debate: [12, 25], break_into_two: [25, 25],
      b_story: [30, 30], fun_and_games: [30, 55], midpoint: [55, 55], bad_guys_close_in: [55, 75], all_is_lost: [75, 75], dark_night: [75, 85],
      break_into_three: [85, 85], finale: [85, 110], final_image: [110, 110],
    } as Record<string, [number, number]>).map(([k, [a, b]]) => [k, [a / 110, b / 110] as [number, number]])),
    windows: {
      theme_stated: { max: 0.10, text: 'Or somewhere within the first 10% of the novel.' },
      catalyst: { max: 0.11, text: '10% or earlier.' },
      break_into_two: { max: 0.25, text: 'Within the first quarter of the novel.' },
      b_story: { max: 0.25, text: 'Within the first 25% of the novel.' },
    },
  },
];

const ACT_NAMES: Record<string, string> = { I: 'Act One', IIA: 'Act Two, first half', IIB: 'Act Two, second half', III: 'Act Three' };

export class Structure {
  constructor(private store: Store, private brain: Brain, private ms: Manuscript) {}

  /** Built-in beat sheets plus her own methods' beat sheets. */
  registry(): Registry { return structureRegistry(this.store); }

  /** The beat sheet that drives this novel's board and placement (R-B-094). Other selected frameworks translate to it. */
  spine(projectId: string): string | null {
    const p = this.brain.project(projectId);
    if (p.profile.spine !== undefined) return (p.profile.spine as string | null);
    const has = new Set(this.brain.elements(projectId, { kind: 'beat' }).map((e) => (JSON.parse((e.attrs_json as string) || '{}') as Record<string, unknown>).template as string ?? 'save_the_cat'));
    return has.has('save_the_cat') ? 'save_the_cat' : [...has][0] ?? null;
  }

  /** Beat elements of this novel in order (the spine's, unless another sheet is named), with their definition. */
  beats(projectId: string, template?: string) {
    const which = template ?? this.spine(projectId);
    const reg = this.registry();
    const els = this.brain.elements(projectId, { kind: 'beat' });
    return els.map((e) => {
      const attrs = JSON.parse((e.attrs_json as string) || '{}') as Record<string, unknown>;
      const t = (attrs.template as string) ?? 'save_the_cat';
      const def = beatDef(t, attrs.template_key as string, reg);
      return { element: e, attrs: { ...attrs, template: t } as Record<string, unknown>, def, group: (attrs.group as string) ?? def?.group, act: (attrs.act as string) ?? def?.act };
    }).filter((b) => b.attrs.template === which).sort((a, b) => (a.element.sort_key as number) - (b.element.sort_key as number));
  }

  /** Turn on a beat sheet: its beats are created once, in order, never duplicated (R-C-013). The first one becomes the spine. */
  applyTemplate(projectId: string, template: string) {
    const defs = template === 'save_the_cat' ? SAVE_THE_CAT : this.registry().beats[template]?.map(toBeatDef);
    if (!defs) throw new NotFoundError('beat sheet');
    const mine = this.beats(projectId, template);
    const existing = new Set(mine.map((b) => b.attrs.template_key));
    const keyToId: Record<string, string> = Object.fromEntries(mine.map((b) => [b.attrs.template_key as string, b.element.id as string]));
    defs.forEach((d, i) => {
      if (existing.has(d.key)) {
        // Her method changed: keep the beat and everything placed on it, and follow its new name and order.
        const b = mine.find((x) => x.attrs.template_key === d.key)!;
        if (b.element.title !== d.name || b.element.sort_key !== i + 1 || b.attrs.act !== d.act) this.brain.updateElement(b.element.id as string, { title: d.name, sortKey: i + 1, attrs: { ...b.attrs, act: d.act, number: d.number, point: d.kind === 'point', retired: false } });
        return;
      }
      const el = this.brain.createElement(projectId, {
        kind: 'beat', title: d.name, sortKey: i + 1, parentId: d.parent ? keyToId[d.parent] ?? null : null,
        attrs: { template, template_key: d.key, number: d.number, ...(template === 'save_the_cat' ? { group: d.group } : {}), act: d.act, point: d.kind === 'point' },
      });
      keyToId[d.key] = el.id;
    });
    // Beats no longer in her method stay, with what is placed on them, marked so she can move things off them.
    for (const b of mine) if (!defs.some((d) => d.key === b.attrs.template_key) && !b.attrs.retired) this.brain.updateElement(b.element.id as string, { attrs: { ...b.attrs, retired: true } });
    const p = this.brain.project(projectId);
    const frameworks = new Set<string>((p.profile.frameworks as string[] | undefined) ?? []);
    frameworks.add(template);
    const spine = p.profile.spine === undefined || p.profile.spine === null ? (this.spineFromBeats(projectId) ?? template) : p.profile.spine;
    this.brain.updateProject(projectId, { profile: { ...p.profile, frameworks: [...frameworks], spine } });
    return this.beats(projectId, template);
  }

  private spineFromBeats(projectId: string) {
    const ts = new Set(this.brain.elements(projectId, { kind: 'beat' }).map((e) => (JSON.parse((e.attrs_json as string) || '{}') as Record<string, unknown>).template as string ?? 'save_the_cat'));
    return ts.has('save_the_cat') ? 'save_the_cat' : [...ts][0] ?? null;
  }

  applySaveTheCat(projectId: string) { return this.applyTemplate(projectId, 'save_the_cat'); }

  /**
   * Make another beat sheet the spine. Nothing placed is lost: placements on the old sheet stay as they were,
   * and if she asks, each one is offered on the matching beat of the new sheet as a candidate, waiting for her.
   */
  setSpine(projectId: string, template: string | null, carry = false) {
    const old = this.spine(projectId);
    let carried = 0;
    this.store.batch({ projectId, actor: 'author', reason: template ? `Use ${this.registry().names[template] ?? template} as the spine` : 'Write without a beat sheet' }, () => {
      if (template) this.applyTemplate(projectId, template);
      const p = this.brain.project(projectId);
      this.brain.updateProject(projectId, { profile: { ...p.profile, spine: template } });
      if (carry && old && template && old !== template) {
        const target = this.beats(projectId, template);
        const from = this.beats(projectId, old);
        for (const e of this.brain.elements(projectId).filter((x) => ['scene_plan', 'event'].includes(x.kind as string))) {
          const at = this.decidedBeat(e.id as string);
          const fb = at ? from.find((b) => b.element.id === at) : null;
          if (!fb) continue;
          const key = translate(old, fb.attrs.template_key as string, template, this.registry());
          const tb = key ? target.find((b) => b.attrs.template_key === key) : null;
          if (!tb) continue;
          const already = this.placements(e.id as string).candidates.some((c) => c.beatId === tb.element.id);
          if (!already) { this.place(e.id as string, tb.element.id as string, 'candidate'); carried++; }
        }
      }
    });
    return { spine: template, carried };
  }

  /** Her placement profiles: the two from her sheets, plus any she imported or made for this novel. */
  profiles(projectId: string): Profile[] {
    const spine = this.spine(projectId) ?? 'save_the_cat';
    const custom = ((this.brain.project(projectId).profile.placement_profiles as (Profile & { template?: string })[] | undefined) ?? []).filter((c) => (c.template ?? 'save_the_cat') === spine);
    if (spine === 'save_the_cat') return [...PROFILES, ...custom];
    const reg = this.registry();
    const defs = reg.beats[spine] ?? [];
    const own = spine.startsWith('method_');
    return [{ key: 'usual', name: own ? 'Your Placement' : 'Usual Placement', source: own ? `${reg.names[spine] ?? spine}, as you set it up` : `${reg.names[spine] ?? spine} as it is usually taught`, at: Object.fromEntries(defs.map((d) => [d.key, d.at])) }, ...custom];
  }

  /** The book's length for placement: target words, or the drafted total when no target is set. */
  private length(projectId: string) {
    const s = settingsOf(this.brain.project(projectId).profile);
    const drafted = this.ms.totalWords(projectId);
    return { target: s.targetWords, drafted, basis: s.targetWords ? 'target' : 'drafted', words: s.targetWords ?? drafted, wpp: s.wordsPerPage };
  }

  /**
   * Landmarks for every beat under each profile: percent, words and estimated pages at each density,
   * plus where the beat's scenes actually fall in the manuscript (planned vs written, R-C-011).
   */
  landmarks(projectId: string) {
    const len = this.length(projectId);
    const beats = this.beats(projectId);
    const written = this.writtenPositions(projectId);
    const total = len.drafted;
    return {
      length: len,
      unit: '% of the manuscript',
      profiles: this.profiles(projectId).map((p) => ({ key: p.key, name: p.name, source: p.source })),
      beats: beats.map((b) => {
        const key = b.attrs.template_key as string;
        const custom = b.attrs.placement as Record<string, [number, number]> | undefined;
        const at = Object.fromEntries(this.profiles(projectId).map((p) => {
          const r = custom?.[p.key] ?? p.at[key];
          if (!r) return [p.key, null];
          const words = [Math.round(r[0] * len.words), Math.round(r[1] * len.words)];
          return [p.key, { percent: r.map((x) => Math.round(x * 1000) / 10), words, pages: Object.fromEntries(len.wpp.map((w) => [w, words.map((x) => Math.max(1, Math.ceil(x / w)))])), window: p.windows?.[key] ?? null }];
        }));
        const w = written[b.element.id as string];
        const writtenPct = w && total > 0 ? Math.round((w.start / total) * 1000) / 10 : null;
        return { id: b.element.id, key, number: b.attrs.number, name: b.element.title, group: b.group, act: b.act, point: b.attrs.point, parentId: b.element.parent_id, at, written: w ? { ...w, percent: writtenPct } : null };
      }),
    };
  }

  /** Where each beat's decided scenes start and end in the drafted manuscript. */
  private writtenPositions(projectId: string) {
    const out: Record<string, { start: number; end: number; scenes: number }> = {};
    const outline = this.ms.outline(projectId);
    for (const ch of outline) for (const sc of ch.scenes) {
      if (!sc.plan_element_id) continue;
      const beat = this.decidedBeat(sc.plan_element_id as string);
      if (!beat) continue;
      const cur = out[beat] ?? { start: sc.words_before, end: sc.words_before + sc.word_count, scenes: 0 };
      cur.start = Math.min(cur.start, sc.words_before); cur.end = Math.max(cur.end, sc.words_before + sc.word_count); cur.scenes++;
      out[beat] = cur;
    }
    return out;
  }

  /** The beat a scene card or event is decided to sit at (its "beat" field's current value), if any. */
  decidedBeat(elementId: string): string | null {
    const v = this.brain.field(elementId, 'beat');
    return (v.current?.value as string | undefined) ?? null;
  }

  /** Candidate beats for an element: decided plus every possibility (R-C-012). */
  placements(elementId: string) {
    const v = this.brain.field(elementId, 'beat');
    return { decided: v.current ? { statementId: v.current.id, beatId: v.current.value as string } : null, candidates: v.possibilities.map((p) => ({ statementId: p.id, beatId: p.value as string, status: p.status })) };
  }

  /** Place a card or event at a beat. 'decide' replaces the decided placement (kept in history); 'candidate' adds an option beside others. */
  place(elementId: string, beatId: string, mode: 'decide' | 'candidate' = 'decide') {
    const el = this.brain.element(elementId);
    const beat = this.brain.element(beatId, el.project_id as string);
    if (beat.kind !== 'beat') throw new ValidationError('That is not a beat.');
    return this.brain.addStatement({ elementId, field: 'beat', value: beatId, status: mode === 'decide' ? 'established' : 'developing', speaker: { kind: 'author' }, supersedes: mode === 'decide' ? 'current' : null });
  }

  /**
   * Every beat she could put a card on, from every method, whether or not the book uses that method: her plan's
   * first, then methods already in the book, then the rest. A writer with no structure can still name a beat.
   */
  beatChoices(projectId: string) {
    const reg = this.registry();
    const spine = this.spine(projectId);
    const sheets: Record<string, { key: string; name: string; act: string }[]> = {
      save_the_cat: SAVE_THE_CAT.map((d) => ({ key: d.key, name: d.name, act: d.act })),
      ...Object.fromEntries(Object.entries(reg.beats).map(([t, bs]) => [t, bs.map((b) => ({ key: b.key, name: b.name, act: b.act }))])),
    };
    const names: Record<string, string> = { save_the_cat: 'Save the Cat', ...reg.names };
    const els = new Map(this.brain.elements(projectId, { kind: 'beat' }).map((e) => { const a = JSON.parse((e.attrs_json as string) || '{}'); return [`${a.template ?? 'save_the_cat'}|${a.template_key}`, { id: e.id as string, lone: !!a.lone }]; }));
    const inBook = (t: string) => sheets[t]!.some((b) => { const x = els.get(`${t}|${b.key}`); return x && !x.lone; });
    const order = Object.keys(sheets).sort((a, b) => Number(b === spine) - Number(a === spine) || Number(inBook(b)) - Number(inBook(a)));
    return { spine, methods: order.map((t) => ({ template: t, name: names[t] ?? t, isSpine: t === spine, inBook: inBook(t), beats: sheets[t]!.map((b) => ({ ...b, id: els.get(`${t}|${b.key}`)?.id ?? null })) })) };
  }

  /** Put a card on a beat of any method. A method the book does not use gets only that one beat, so its card
   *  has somewhere to stand; her plan and her board are left as they are. */
  placeOnBeat(elementId: string, template: string, key: string) {
    const el = this.brain.element(elementId);
    const projectId = el.project_id as string;
    const m = this.beatChoices(projectId).methods.find((x) => x.template === template);
    const i = m?.beats.findIndex((b) => b.key === key) ?? -1;
    if (!m || i < 0) throw new NotFoundError('beat');
    const b = m.beats[i]!;
    let beatId = b.id;
    this.store.batch({ projectId, actor: 'author', reason: `Put "${el.title}" on ${b.name} (${m.name})` }, () => {
      if (!beatId) {
        const p = this.brain.project(projectId);
        if (p.profile.spine === undefined) this.brain.updateProject(projectId, { profile: { ...p.profile, spine: this.spine(projectId) } });
        const def = template === 'save_the_cat' ? SAVE_THE_CAT[i]! : null;
        beatId = this.brain.createElement(projectId, { kind: 'beat', title: b.name, sortKey: i + 1, attrs: { template, template_key: key, act: b.act, number: def?.number ?? null, ...(def ? { group: def.group } : {}), lone: true } }).id as string;
      }
      this.place(elementId, beatId);
    });
    return this.placements(elementId);
  }

  /** Take a card off its beat. The placement stays in its history. */
  unplace(elementId: string) {
    const d = this.placements(elementId).decided;
    if (d) this.brain.retractStatement(d.statementId as string);
    return this.placements(elementId);
  }

  /** A scene card on the board: a scene plan, optionally linked to a manuscript scene. */
  addCard(projectId: string, input: { title: string; beatId?: string | null; mode?: 'decide' | 'candidate' }) {
    const cards = this.brain.elements(projectId, { kind: 'scene_plan' });
    const el = this.brain.createElement(projectId, { kind: 'scene_plan', title: input.title, sortKey: (cards.reduce((m, c) => Math.max(m, c.sort_key as number), 0) || 0) + 1 });
    if (input.beatId) this.place(el.id, input.beatId, input.mode ?? 'decide');
    return el;
  }

  /**
   * Her scene cards in story order: by the beat each is decided at (or, failing that, the first beat
   * it might go at), then by the card's own order. Cards on no beat come last. Each says whether it
   * has been written yet, so the plan can lead straight into the writing.
   */
  plannedOrder(projectId: string) {
    const beats = this.beats(projectId);
    const rank = new Map<string, number>(); beats.forEach((b, i) => rank.set(b.element.id as string, i));
    const names = new Map<string, string>(beats.map((b) => [b.element.id as string, b.element.title as string]));
    const written = new Map((this.store.db.prepare('SELECT id, plan_element_id, word_count FROM scenes WHERE project_id=? AND deleted_at IS NULL AND plan_element_id IS NOT NULL').all(projectId) as Row[]).map((r) => [r.plan_element_id as string, r]));
    return this.brain.elements(projectId, { kind: 'scene_plan' }).map((c) => {
      const pm = this.placements(c.id as string);
      const beatId = pm.decided?.beatId ?? pm.candidates[0]?.beatId ?? null;
      const sc = written.get(c.id as string);
      return { id: c.id as string, title: c.title as string, sort: c.sort_key as number, beatId, beat: beatId ? names.get(beatId) ?? null : null, decided: !!pm.decided, sceneId: (sc?.id as string) ?? null, words: (sc?.word_count as number) ?? 0 };
    }).sort((a, b) => (a.beatId ? rank.get(a.beatId) ?? 999 : 1000) - (b.beatId ? rank.get(b.beatId) ?? 999 : 1000) || a.sort - b.sort);
  }

  /** The board: four rows (acts) of beats, each with its decided cards and candidate cards (R-C-004). */
  board(projectId: string) {
    const beats = this.beats(projectId);
    const cards = this.brain.elements(projectId, { kind: 'scene_plan' });
    const scenes = this.store.db.prepare('SELECT id, title, plan_element_id, status, word_count, chapter_id FROM scenes WHERE project_id=? AND deleted_at IS NULL').all(projectId) as Row[];
    const sceneOf = (planId: string) => scenes.find((s) => s.plan_element_id === planId) ?? null;
    const attrsOf = (c: Row): Record<string, unknown> => { try { return JSON.parse(String(c.attrs_json ?? '{}')); } catch { return {}; } };
    const cardInfo = (c: Row) => {
      const pm = this.placements(c.id as string);
      const pm2 = this.brain.field(c.id as string, 'value_start'), pm3 = this.brain.field(c.id as string, 'value_end'), cf = this.brain.field(c.id as string, 'conflict');
      return { id: c.id, title: c.title, sort: c.sort_key, reserved: c.reserved, scene: sceneOf(c.id as string), placements: pm, valueStart: pm2.latest?.value ?? null, valueEnd: pm3.latest?.value ?? null, conflict: cf.latest?.value ?? null, depthStart: attrsOf(c).depth_start ?? null, depthEnd: attrsOf(c).depth_end ?? null };
    };
    // A placement on a beat that is no longer in this novel (removed, or another sheet) is not a spot on this board.
    const live = new Set(beats.map((b) => b.element.id as string));
    const infos = cards.map(cardInfo).map((c) => ({ ...c, onBeat: !!c.placements.decided && live.has(c.placements.decided.beatId), mightBe: c.placements.candidates.some((p) => live.has(p.beatId)) }));
    const rows = (['I', 'IIA', 'IIB', 'III'] as const).map((act) => ({
      act, name: ACT_NAMES[act],
      beats: beats.filter((b) => b.act === act && !b.element.parent_id).map((b) => ({
        id: b.element.id, key: b.attrs.template_key, number: b.attrs.number, name: b.element.title, group: b.group,
        children: beats.filter((c) => c.element.parent_id === b.element.id).map((c) => ({ id: c.element.id, name: c.element.title, candidates: infos.filter((x) => !x.onBeat && x.placements.candidates.some((p) => p.beatId === c.element.id)) })),
        cards: infos.filter((c) => c.placements.decided?.beatId === b.element.id || beats.some((ch) => ch.element.parent_id === b.element.id && c.placements.decided?.beatId === ch.element.id)).sort((x, y) => (x.sort as number) - (y.sort as number)),
        candidates: infos.filter((c) => !c.onBeat && c.placements.candidates.some((p) => p.beatId === b.element.id)),
      })),
    }));
    // Snyder's Board numbers its cards: decided cards, in the order the Board shows them (each beat's own
    // cards, then each of its steps' cards), counted straight through all four rows.
    const numbers: Record<string, number> = {};
    let n = 0;
    const counted = rows.map((r) => {
      let count = 0;
      for (const bt of r.beats) {
        const order = [bt.id, ...bt.children.map((ch) => ch.id)];
        for (const at of order) for (const c of bt.cards) if (c.placements.decided?.beatId === at && numbers[c.id as string] === undefined) { numbers[c.id as string] = ++n; count++; }
      }
      return { ...r, count };
    });
    // Not decided anywhere. Of those, the ones with no "might go here" either have no spot at all.
    const unplaced = infos.filter((c) => !c.onBeat);
    const unspotted = unplaced.filter((c) => !c.mightBe);
    return { rows: counted, numbers, unplaced, unspotted, worlds: WORLDS };
  }

  /**
   * The book's shape in one line, for the strip above every page. With a beat sheet: each beat at its
   * place, the cards decided there and the ones that only might go there. Without one (she finds the
   * story as she writes): the chapters as they stand, by words. Either way, where she is now.
   */
  strip(projectId: string, sceneId?: string | null) {
    const top = this.beats(projectId).filter((b) => !b.element.parent_id);
    const scene = sceneId ? this.store.db.prepare('SELECT id, chapter_id, plan_element_id FROM scenes WHERE id=? AND project_id=? AND deleted_at IS NULL').get(sceneId, projectId) as Row | undefined : undefined;
    if (top.length) {
      const cards = this.brain.elements(projectId, { kind: 'scene_plan' }).map((c) => ({ id: c.id as string, p: this.placements(c.id as string) }));
      const n = top.length;
      const parentOf = (beatId: string) => { const e = this.store.get('elements', beatId); return (e?.parent_id as string | null) ?? beatId; };
      const spine = this.spine(projectId);
      const defs: StructBeat[] = spine === 'save_the_cat' ? saveTheCatAsBeats() : (this.registry().beats[spine ?? ''] ?? []);
      const hereBeat = scene?.plan_element_id ? this.decidedBeat(scene.plan_element_id as string) : null;
      // Written: a beat with a scene that has words in it, from a card decided there (or on one of its steps).
      const written = new Set<string>();
      for (const sc of this.store.db.prepare('SELECT plan_element_id FROM scenes WHERE project_id=? AND deleted_at IS NULL AND plan_element_id IS NOT NULL AND word_count > 0').all(projectId) as Row[]) {
        const b = this.decidedBeat(sc.plan_element_id as string); if (b) written.add(parentOf(b));
      }
      // Writing now, on its own: the beat of the scene she most recently wrote in, when that scene came from a card on a beat.
      const last = this.store.db.prepare(`SELECT s.plan_element_id FROM scene_revisions r JOIN scenes s ON s.id = r.scene_id WHERE s.project_id=? AND s.deleted_at IS NULL AND (r.reason='save' OR r.reason LIKE 'save, pasted %') ORDER BY r.created_at DESC LIMIT 1`).get(projectId) as Row | undefined;
      const autoBeat = last?.plan_element_id ? this.decidedBeat(last.plan_element_id as string) : null;
      return {
        mode: 'beats' as const,
        acts: ACT_NAMES,
        segments: top.map((b, i) => {
          const def = defs.find((d) => d.key === b.attrs.template_key);
          const at = def?.at ?? [i / n, (i + 1) / n];
          const id = b.element.id as string;
          return { id, name: b.element.title as string, act: (b.act as string) ?? 'I', from: at[0], to: Math.max(at[1], at[0]), moment: def?.moment ?? null, written: written.has(id),
            decided: cards.filter((c) => c.p.decided && parentOf(c.p.decided.beatId) === id).length,
            maybe: cards.filter((c) => !c.p.decided && c.p.candidates.some((x) => parentOf(x.beatId) === id)).length };
        }),
        here: hereBeat ? parentOf(hereBeat) : null,
        auto: autoBeat ? parentOf(autoBeat) : null,
        writingNow: (() => { const w = settingsOf(this.brain.project(projectId).profile).writingNow; return w ? w.filter((id) => top.some((b) => b.element.id === id)) : null; })(),
        // Where her plan says she is: the beat of the first card in story order with no words yet.
        next: (() => { const c = this.plannedOrder(projectId).find((x) => !x.words || x.words <= 0); return c?.beatId ? parentOf(c.beatId) : null; })(),
      };
    }
    const chapters = this.ms.outline(projectId);
    const total = chapters.reduce((a, c) => a + (c.word_count as number), 0);
    let run = 0;
    return {
      mode: 'chapters' as const,
      acts: ACT_NAMES,
      segments: chapters.map((c, i) => {
        const w = total ? (c.word_count as number) / total : 1 / Math.max(1, chapters.length);
        const seg = { id: c.id as string, name: (c.title as string) || `Chapter ${i + 1}`, act: '', from: run, to: run + w, decided: c.scenes.length, maybe: 0 };
        run += w; return seg;
      }),
      here: (scene?.chapter_id as string | undefined) ?? null,
    };
  }

  /** One beat in her teaching format with this book's own fields (R-C-014). */
  beatDetail(beatId: string) {
    const page = this.brain.elementPage(beatId);
    const attrs = page.element.attrs as Record<string, unknown>;
    const template = (attrs.template as string) ?? 'save_the_cat';
    const reg = this.registry();
    const def = beatDef(template, attrs.template_key as string, reg);
    const pair = template === 'save_the_cat' ? PAIRS.find((p) => p.a === def?.key || p.b === def?.key) ?? null : null;
    const alsoCalled = Object.keys(reg.names).filter((t) => t !== template).map((t) => { const k = translate(template, attrs.template_key as string, t, reg); const d = k ? beatDef(t, k, reg) : null; return d ? { framework: reg.names[t]!, name: d.name } : null; }).filter(Boolean);
    return { page, def, pair, world: def && template === 'save_the_cat' ? WORLDS[def.group] : null, alsoCalled, template };
  }

  /** Questions (never errors) about the beat sheet as it stands (R-C-009, R-C-019, R-C-023). */
  /**
   * How much room each Save the Cat beat takes (Brody: single-scene or multi-scene), how many scene cards it
   * holds, and, for a multi-scene beat, about how many words and scenes its stretch of the book comes to.
   * A single-scene beat asks when its cards spread past one scene or one chapter; a multi-scene beat asks
   * when it holds just one card. An empty beat is not planned yet, so it never asks.
   */
  room(projectId: string) {
    const board = this.board(projectId);
    const len = this.length(projectId);
    const lengths = (this.store.db.prepare('SELECT word_count FROM scenes WHERE project_id=? AND deleted_at IS NULL AND word_count>0').all(projectId) as Row[]).map((r) => r.word_count as number).sort((a, b) => a - b);
    const usual = lengths.length >= 3 ? lengths[Math.floor(lengths.length / 2)]! : null;
    const out: Record<string, { size: 'single' | 'multi'; cards: number; chapters: number; words: number | null; scenes: number | null; usual: number | null; target: number | null; question: string | null }> = {};
    for (const b of this.beats(projectId)) {
      const br = b.def?.brody;
      if (!br?.size || b.element.parent_id) continue;
      const row = board.rows.flatMap((r) => r.beats).find((x) => x.id === b.element.id);
      const cards = row?.cards ?? [];
      const units = new Set(cards.map((c) => (c.scene?.chapter_id as string | undefined) ?? `card:${c.id as string}`)).size;
      const name = b.element.title as string;
      const words = br.range && len.basis === 'target' && len.words ? Math.round(((br.range[1] - br.range[0]) * len.words) / 100) * 100 : null;
      let question: string | null = null;
      if (br.size === 'single' && cards.length > 1 && units > 1) question = `${name} is a single-scene beat and holds ${cards.length} scene cards. A single-scene beat lands in one scene or one chapter. Is all of this the ${name}${SPILL[b.attrs.template_key as string] ? `, or is some of it the ${SPILL[b.attrs.template_key as string]}` : ''}?`;
      if (br.size === 'multi' && cards.length === 1) question = `${name} is a multi-scene beat with 1 scene card. It spans several scenes or chapters. Is it getting the room it needs?`;
      out[b.element.id as string] = { size: br.size, cards: cards.length, chapters: units, words, scenes: words && usual ? Math.max(2, Math.round(words / usual)) : null, usual, target: len.basis === 'target' ? len.words : null, question };
    }
    return out;
  }

  questions(projectId: string, profileKey = 'brody') {
    const out: { beatId: string | null; text: string }[] = [];
    for (const [beatId, r] of Object.entries(this.room(projectId))) if (r.question) out.push({ beatId, text: r.question });
    const beats = this.beats(projectId);
    const byKey = (k: string) => beats.find((b) => b.attrs.template_key === k);
    const polarity = (k: string) => { const b = byKey(k); return b ? (this.brain.field(b.element.id as string, 'polarity').current?.value as string | undefined) : undefined; };
    const mp = polarity('midpoint'), ail = polarity('all_is_lost');
    if (mp && ail && mp === ail) out.push({ beatId: byKey('all_is_lost')!.element.id as string, text: `Your Midpoint and All Is Lost are both "${mp}". Your rule says they are the inverse of each other. Intended?` });
    const lm = this.landmarks(projectId);
    const prof = this.profiles(projectId).find((p) => p.key === profileKey) ?? this.profiles(projectId)[0]!;
    for (const b of lm.beats) {
      const win = prof.windows?.[b.key];
      if (win && b.written?.percent != null && b.written.percent / 100 > win.max) out.push({ beatId: b.id as string, text: `${b.name} starts at ${b.written.percent}% of the manuscript. Your sheet says: "${win.text}" Intended?` });
    }
    // A disaster is a reversal, never a win (Ingermanson).
    for (const e of this.brain.elements(projectId).filter((x) => ['event', 'scene_plan'].includes(x.kind as string))) {
      const cls = this.brain.field(e.id as string, 'classification').current?.value as string | undefined;
      const beat = this.decidedBeat(e.id as string);
      const bk = beat ? beats.find((b) => b.element.id === beat)?.attrs.template_key : null;
      if (cls === 'win' && (bk === 'break_into_two' || bk === 'midpoint' || bk === 'all_is_lost')) out.push({ beatId: beat, text: `"${e.title}" is marked as a win at a disaster beat. A disaster is a reversal, never a win. Intended?` });
    }
    return out;
  }
}

export function profileByKey(key: string) { const p = PROFILES.find((x) => x.key === key); if (!p) throw new NotFoundError('placement profile'); return p; }

/** A beat's definition in any of the beat sheets. */
export function beatDef(template: string, key: string, reg?: Registry): BeatDef | null {
  if (template === 'save_the_cat') return SAVE_THE_CAT.find((d) => d.key === key) ?? null;
  const d = (reg?.beats ?? BUILT_IN)[template]?.find((x) => x.key === key);
  return d ? toBeatDef(d) : null;
}

function toBeatDef(d: StructBeat): BeatDef {
  return { key: d.key, number: d.number, name: d.name, act: d.act, kind: d.kind, group: undefined as unknown as BeatDef['group'], description: d.description, test: d.test, window: `Usually around ${Math.round(d.at[0] * 100)}%${d.at[1] !== d.at[0] ? ` to ${Math.round(d.at[1] * 100)}%` : ''} of the book.` };
}

/** The matching beat in another framework, by the moment both name (her Master Translation). */
export function translate(from: string, key: string, to: string, reg?: Registry): string | null {
  const beats = reg?.beats ?? BUILT_IN;
  const moment = from === 'save_the_cat' ? SAVE_THE_CAT_MOMENTS[key] : beats[from]?.find((d) => d.key === key)?.moment;
  if (!moment) return null;
  if (to === 'save_the_cat') return Object.entries(SAVE_THE_CAT_MOMENTS).find(([, m]) => m === moment)?.[0] ?? null;
  return beats[to]?.find((d) => d.moment === moment)?.key ?? null;
}

/** Save the Cat as a starting point for a method of her own. */
export function saveTheCatAsBeats(): StructBeat[] {
  const at = PROFILES[0]!.at;
  return SAVE_THE_CAT.filter((d) => !d.parent).map((d) => ({ key: d.key, number: d.number, name: d.name, act: d.act, kind: d.kind, at: at[d.key] ?? [0, 0], description: d.description ?? '', test: d.test, moment: SAVE_THE_CAT_MOMENTS[d.key] }));
}
