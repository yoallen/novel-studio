import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// The Dictionary and Thesaurus. Built in: Princeton's WordNet 3.1, offline, no ads, nothing sent anywhere.
// Online, if she chooses it: Wiktionary, read by the program and shown in its own pages (no ads), credited.

type Synset = [pos: string, words: string[], def: string, examples: string[], similar: number[], opposite: number[], broader: number[]];
let db: { s: Synset[]; i: Record<string, number[]>; x?: Record<string, string[]> } | null = null;
function load() {
  if (db) return db;
  const here = dirname(fileURLToPath(import.meta.url));
  const file = [join(here, 'data', 'wordnet.json.gz'), join(here, 'wordnet.json.gz')].find((f) => existsSync(f));
  if (!file) throw new Error('The built-in dictionary is missing from this copy of the program.');
  db = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
  return db!;
}

const POS: Record<string, string> = { n: 'Noun', v: 'Verb', a: 'Adjective', r: 'Adverb' };

/** The base forms a word could be: tides to tide, walked to walk, darkest to dark. */
export function baseForms(word: string): string[] {
  const w = word.trim().toLowerCase().replace(/[’]/g, "'");
  const out = [w];
  const rules: [RegExp, string][] = [[/ies$/, 'y'], [/ses$/, 's'], [/xes$/, 'x'], [/zes$/, 'z'], [/ches$/, 'ch'], [/shes$/, 'sh'], [/men$/, 'man'], [/s$/, ''],
    [/ied$/, 'y'], [/ed$/, 'e'], [/ed$/, ''], [/ing$/, 'e'], [/ing$/, ''], [/([bdgklmnprt])\1(ed|ing)$/, '$1'], [/est$/, 'e'], [/est$/, ''], [/er$/, 'e'], [/er$/, ''], [/iest$/, 'y'], [/ier$/, 'y']];
  for (const [re, to] of rules) if (re.test(w)) out.push(w.replace(re, to));
  return [...new Set(out)].filter((x) => x.length > 1);
}

export interface Meaning { pos: string; definition: string; examples: string[]; words: string[]; similar: string[]; opposites: string[]; broader: string[] }

/** Every meaning of a word, grouped as Word does it: the meaning first, then other words for that meaning. */
export function lookUp(word: string): { word: string; found: string | null; meanings: Meaning[] } {
  const d = load();
  // The word as typed, its irregular base forms (swept, sweep), then its regular ones (tides, tide).
  const w = word.trim().toLowerCase();
  const forms = [...new Set([w, ...(d.x?.[w] ?? []), ...baseForms(word)])].filter((f) => d.i[f]?.length);
  if (!forms.length) return { word, found: null, meanings: [] };
  const found = forms.length > 1 && forms[0] === w ? forms[1]! : forms[0]!;
  const ids = [...new Set(forms.flatMap((f) => d.i[f]!))];
  const wordsOf = (ids: number[], skip: string) => [...new Set(ids.flatMap((k) => d.s[k]![1]))].filter((x) => x.toLowerCase() !== skip).slice(0, 12);
  const meanings = ids.map((k) => {
    const [pos, words, def, examples, sim, opp, brd] = d.s[k]!;
    const skip = (x: string) => forms.includes(x.toLowerCase());
    return { pos: POS[pos] ?? pos, definition: def, examples, words: words.filter((x) => !skip(x)), similar: wordsOf(sim, found).filter((x) => !skip(x)), opposites: wordsOf(opp, found).filter((x) => !skip(x)), broader: wordsOf(brd, found).filter((x) => !skip(x)) };
  });
  return { word, found, meanings };
}

/** "Tip of my tongue": words whose meaning holds every word she typed. */
export function tipOfTongue(description: string, limit = 20) {
  const d = load();
  const terms = description.toLowerCase().split(/[^a-z']+/).filter((t) => t.length > 2 && !STOP.has(t));
  if (!terms.length) return [];
  const out: { word: string; pos: string; definition: string }[] = [];
  for (const s of d.s) {
    const def = s[2].toLowerCase();
    if (terms.every((t) => new RegExp(`\\b${t}`).test(def))) { out.push({ word: s[1][0]!, pos: POS[s[0]] ?? s[0], definition: s[2] }); if (out.length >= limit) break; }
  }
  return out;
}
const STOP = new Set(['the', 'and', 'for', 'that', 'with', 'something', 'someone', 'when', 'what', 'who', 'are', 'was', 'you', 'your', 'from', 'into', 'like', 'word', 'means']);

/** Wiktionary, online: its definitions read from its public service and shown in the program's own pages. */
export async function wiktionary(word: string, http: typeof fetch = fetch) {
  const r = await http(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.trim())}`, { headers: { 'user-agent': 'StoryCanon/1 (writer\'s desktop program)' } });
  if (r.status === 404) return { word, meanings: [] as { pos: string; definitions: { definition: string; examples: string[] }[] }[] };
  if (!r.ok) throw new Error('Wiktionary did not answer. Check the internet connection, or use the built-in dictionary.');
  const j = await r.json() as Record<string, { partOfSpeech: string; definitions: { definition: string; examples?: string[] }[] }[]>;
  const strip = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  return { word, meanings: (j.en ?? []).map((m) => ({ pos: m.partOfSpeech, definitions: m.definitions.map((x) => ({ definition: strip(x.definition), examples: (x.examples ?? []).map(strip).slice(0, 2) })).filter((x) => x.definition) })) };
}
