// Builds the offline Dictionary and Thesaurus from Princeton's WordNet 3.1 (the wordnet-db package):
// every meaning, its words, its definition and examples, and its links (similar, opposite, broader),
// packed small into src/core/data/wordnet.json.gz. WordNet license: see node_modules/wordnet-db/LICENSE.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const dir = require.resolve('wordnet-db').replace(/index\.js$/, '') + 'dict/';
const files = { n: 'noun', v: 'verb', a: 'adj', r: 'adv' };
const synsets = []; const at = new Map(); const raw = [];
for (const [p, f] of Object.entries(files)) {
  for (const line of readFileSync(dir + 'data.' + f, 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue;
    const [head, ...g] = line.split(' | ');
    const t = head.trim().split(/\s+/);
    const offset = t[0], wc = parseInt(t[3], 16);
    const words = [];
    for (let i = 0; i < wc; i++) words.push(t[4 + i * 2].replace(/\(.*\)$/, '').replace(/_/g, ' '));
    let k = 4 + wc * 2; const pc = parseInt(t[k], 10); k++;
    const ptrs = [];
    for (let i = 0; i < pc; i++) { ptrs.push([t[k], t[k + 1] + t[k + 2]]); k += 4; }
    const gloss = g.join(' | ').trim();
    const ex = [...gloss.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const def = gloss.replace(/;?\s*"[^"]*"/g, '').replace(/[;\s]+$/, '').trim();
    const pos = p === 'a' || t[2] === 's' ? 'a' : p;
    at.set(p + offset, synsets.length);
    raw.push(ptrs);
    synsets.push([pos, [...new Set(words)], def, ex.slice(0, 2)]);
  }
}
const key = (sym, id) => { const [o, pp] = [id.slice(0, -1), id.slice(-1)]; return at.get((pp === 's' ? 'a' : pp) + o); };
synsets.forEach((s, i) => {
  const ptrs = raw[i];
  const pick = (sym) => [...new Set(ptrs.filter(([x]) => x === sym).map(([, id]) => key(sym, id)).filter((x) => x != null))];
  s.push(pick('&'), pick('!'), pick('@'));
});
const index = Object.create(null);
synsets.forEach((s, i) => { for (const w of s[1]) { const l = w.toLowerCase(); (index[l] ??= []).push(i); } });
// Irregular forms (swept to sweep, went to go), from WordNet 3.0's exception lists (same Princeton license).
const exc = Object.create(null);
for (const f of ['noun', 'verb', 'adj', 'adv']) for (const line of readFileSync(new URL(`./wordnet-exc/${f}.exc`, import.meta.url), 'utf8').split('\n')) {
  const [form, ...bases] = line.trim().split(/\s+/);
  if (!form || !bases.length) continue;
  const k = form.replace(/_/g, ' '); exc[k] = [...new Set([...(exc[k] ?? []), ...bases.map((b) => b.replace(/_/g, ' '))])];
}
const out = gzipSync(Buffer.from(JSON.stringify({ s: synsets, i: index, x: exc })), { level: 9 });
writeFileSync(new URL('../src/core/data/wordnet.json.gz', import.meta.url), out);
console.log(`WordNet: ${synsets.length} meanings, ${Object.keys(index).length} words, ${(out.length / 1048576).toFixed(1)} MB`);
