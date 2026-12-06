// The self-editing pass: her own words, counted, for revision. Rules only, no AI, nothing sent anywhere.
// It points; it never changes a word, and it is never shown while she drafts.

import { Store, Row } from './store.js';
import { Manuscript } from './manuscript.js';
import { settingsOf, type StyleRule } from './settings.js';
import { echoes, watch, longSentences, tokenize, DEFAULT_WATCH_WORDS } from './revise.js';

/** Words ending in -ly that are not adverbs, or that no reviser would cut. */
const NOT_ADVERBS = new Set(('only family early likely unlikely friendly lonely lovely ugly holy silly belly jelly bully rally reply supply apply ally fly july italy '
  + 'daily weekly monthly yearly nightly hourly elderly costly deadly lively manly womanly motherly fatherly sisterly brotherly orderly '
  + 'chilly curly hilly jolly oily smelly woolly wily surly burly gangly homely kindly comely courtly cowardly ghostly heavenly earthly '
  + 'scholarly worldly beastly bodily godly sickly stately timely unruly assembly anomaly butterfly dragonfly firefly gully lily emily sally kelly molly polly billy holly '
  + 'reply rely multiply comply imply').split(/\s+/));

export const WEAK_PATTERNS: { key: string; label: string; why: string; re: RegExp }[] = [
  { key: 'was-ing', label: 'Was Doing', why: '"She was walking" holds the action at arm’s length. "She walked" puts it in front of the reader.', re: /\b(?:was|were|is|are|been)\s+(?!going\b)(\p{L}{3,}ing)\b/giu },
  { key: 'there-was', label: 'There Was, It Was', why: 'An empty start. The sentence often gets stronger when the real subject comes first.', re: /\b(?:there|it)\s+(?:was|were|is|are)\b/giu },
  { key: 'began-to', label: 'Began To, Started To', why: 'The character usually just does it. "Began to cry" is rarely stronger than "cried".', re: /\b(?:began|begun|begin|begins|beginning|started|starts|start|starting)\s+to\b/giu },
  { key: 'got', label: 'Got and Get', why: 'A placeholder verb. A specific one shows more: grabbed, earned, caught, reached.', re: /\b(?:got|gotten|get|gets|getting)\b/giu },
  { key: 'seemed', label: 'Seemed, Appeared', why: 'A hedge between the reader and the thing. Say what it is, or show why it only seems so.', re: /\b(?:seemed|seems|seem|appeared)\s+(?:to|like|as)\b/giu },
];

export interface Hit { range: [number, number]; phrase: string }
export interface Group { key: string; label: string; why?: string; count: number; hits: Hit[] }

export function adverbs(text: string, ignore: Set<string>): Group[] {
  const by = new Map<string, Hit[]>();
  for (const t of tokenize(text)) {
    const w = t.word.toLowerCase();
    if (w.length < 5 || !w.endsWith('ly') || NOT_ADVERBS.has(w) || ignore.has(w)) continue;
    by.set(w, [...(by.get(w) ?? []), { range: [t.start, t.end], phrase: t.word }]);
  }
  return [...by.entries()].map(([w, hits]) => ({ key: w, label: w, count: hits.length, hits })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function weakVerbs(text: string): Group[] {
  return WEAK_PATTERNS.map((p) => {
    const hits: Hit[] = [];
    for (const m of text.matchAll(p.re)) hits.push({ range: [m.index!, m.index! + m[0].length], phrase: m[0] });
    return { key: p.key, label: p.label, why: p.why, count: hits.length, hits };
  }).filter((g) => g.count > 0);
}

export const CHECKS = [
  { key: 'adverbs', name: 'Adverbs', teach: 'Words ending in -ly that tell how something was done. One strong verb often does the work of a weak verb and an adverb: "ran quickly" becomes "sprinted".' },
  { key: 'watch', name: 'Your Watch Words', teach: 'The words you lean on, from your own list. Each is fine once; many in a chapter start to show.' },
  { key: 'weak', name: 'Weak Verbs', teach: 'Verb patterns that soften the action: was doing, there was, began to, got, seemed to.' },
  { key: 'echoes', name: 'Repeated Words', teach: 'The same word used again close together. Sometimes that is rhythm; often it is an echo the reader hears.' },
  { key: 'long', name: 'Long Sentences', teach: 'Sentences over 40 words, where a reader may lose the thread. Some earn their length; you decide.' },
  { key: 'style', name: 'Your Style Sheet', teach: 'Places the book breaks its own rules: a form your style sheet says the book never uses, or a word written with different capitals than the sheet gives it.' },
] as const;
export type CheckKey = (typeof CHECKS)[number]['key'];

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Where the text breaks the book's own style sheet: a "never" form, or the word with other capitals. */
export function styleBreaks(text: string, sheet: StyleRule[]): Group[] {
  const out: Group[] = [];
  for (const r of sheet) {
    const hits: Hit[] = [];
    for (const n of r.never) for (const m of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(?![\\p{L}\\p{N}])`, 'giu'))) hits.push({ range: [m.index!, m.index! + m[0].length], phrase: m[0] });
    // Capitals: only when the sheet's word has a capital in it. A lowercase word starting a sentence is fine.
    if (/\p{Lu}/u.test(r.word)) for (const m of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${esc(r.word)}(?![\\p{L}\\p{N}])`, 'giu'))) if (m[0] !== r.word) hits.push({ range: [m.index!, m.index! + m[0].length], phrase: m[0] });
    if (hits.length) out.push({ key: r.word.toLowerCase(), label: r.word, why: r.rule || undefined, count: hits.length, hits: hits.sort((a, b) => a.range[0] - b.range[0]) });
  }
  return out;
}

export interface SceneFinding { id: string; title: string; chapter: number; count: number; items: { label: string; count: number; first: string; nth: number }[] }

export class SelfEdit {
  constructor(private store: Store, private ms: Manuscript) {}

  /** Every check over the chosen chapters (or the whole book), totals first, then scene by scene. */
  pass(projectId: string, opts: { chapterId?: string | null } = {}) {
    const p = this.store.db.prepare('SELECT profile_json FROM projects WHERE id=?').get(projectId) as Row | undefined;
    const st = settingsOf(p ? JSON.parse(String(p.profile_json ?? '{}')) : {});
    const watchList = st.watchWords.length ? st.watchWords : DEFAULT_WATCH_WORDS;
    const outline = this.ms.outline(projectId);
    const names = new Set((this.store.db.prepare("SELECT title, attrs_json FROM elements WHERE project_id=? AND deleted_at IS NULL AND kind IN ('character','location')").all(projectId) as Row[])
      .flatMap((e) => [String(e.title), ...((JSON.parse(String(e.attrs_json || '{}')).aliases as string[] | undefined) ?? [])]).flatMap((n) => n.toLowerCase().split(/\s+/)));
    const totals: Record<CheckKey, Map<string, { label: string; why?: string; count: number; scenes: number }>> = { adverbs: new Map(), watch: new Map(), weak: new Map(), echoes: new Map(), long: new Map(), style: new Map() };
    const scenes: Record<CheckKey, SceneFinding[]> = { adverbs: [], watch: [], weak: [], echoes: [], long: [], style: [] };
    let words = 0;
    outline.forEach((c, ci) => {
      if (opts.chapterId && c.id !== opts.chapterId) return;
      for (const s of c.scenes as Row[]) {
        const text = String((this.store.db.prepare('SELECT text FROM scenes WHERE id=?').get(s.id) as Row | undefined)?.text ?? '');
        if (!text.trim()) continue;
        words += tokenize(text).length;
        const groups: Record<CheckKey, Group[]> = {
          adverbs: adverbs(text, new Set([...names, ...watchList.map((w) => w.toLowerCase())])), // a watch word is counted once, with her watch words
          watch: watch(text, watchList).map((w) => ({ key: w.phrase.toLowerCase(), label: w.phrase, count: w.count, hits: w.ranges.map((r) => ({ range: r, phrase: text.slice(r[0], r[1]) })) })),
          weak: weakVerbs(text),
          echoes: echoes(text, { ignore: [...names] }).filter((e) => e.count >= 3).map((e) => ({ key: e.key, label: e.words[0]!, count: e.count, hits: e.ranges.map((r) => ({ range: r, phrase: text.slice(r[0], r[1]) })) })),
          style: styleBreaks(text, st.styleSheet),
          long: longSentences(text).map((l, i) => ({ key: `long${i}`, label: `${l.words} words: ${l.preview}…`, count: 1, hits: [{ range: l.range, phrase: text.slice(l.range[0], Math.min(l.range[1], l.range[0] + 60)) }] })),
        };
        for (const k of Object.keys(groups) as CheckKey[]) {
          const gs = groups[k];
          if (!gs.length) continue;
          const count = gs.reduce((a, g) => a + g.count, 0);
          for (const g of gs) {
            const key = k === 'long' ? 'long' : g.key;
            const t = totals[k].get(key) ?? { label: k === 'long' ? 'Over 40 words' : g.label, why: g.why, count: 0, scenes: 0 };
            t.count += g.count; t.scenes += 1; totals[k].set(key, t);
          }
          scenes[k].push({ id: s.id as string, title: String(s.title || 'Untitled scene'), chapter: ci + 1, count,
            items: gs.slice(0, 12).map((g) => { const first = g.hits[0]!; return { label: g.label, count: g.count, first: first.phrase, nth: nthOf(text, first) }; }) });
        }
      }
    });
    const per1000 = (n: number) => (words ? Math.round((n / words) * 10000) / 10 : 0);
    return {
      words,
      checks: CHECKS.map((c) => {
        const list = [...totals[c.key].values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
        const count = list.reduce((a, t) => a + t.count, 0);
        return { key: c.key, name: c.name, teach: c.teach, count, per1000: per1000(count), top: list.slice(0, 12), scenes: scenes[c.key].sort((a, b) => b.count - a.count).slice(0, 30) };
      }),
      chapters: outline.map((c, i) => ({ id: c.id as string, number: i + 1, title: String(c.title ?? '') })),
    };
  }
}

/** Which occurrence of the phrase this is in the text, so the page can select the very one. */
function nthOf(text: string, h: Hit) {
  const p = h.phrase.toLowerCase(); const lower = text.toLowerCase();
  let n = 0; let i = lower.indexOf(p);
  while (i !== -1 && i < h.range[0]) { n++; i = lower.indexOf(p, i + 1); }
  return n;
}
