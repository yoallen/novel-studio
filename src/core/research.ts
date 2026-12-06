import type { Store } from './store.js';
import { ValidationError } from './store.js';
import type { Brain } from './brain.js';

// The Research Room's keeping: her search engine, sites she allows ads on, Trusted Sources (one vault for the
// whole library, each book pinning the ones it uses), and clips with their attribution. Nothing she signs into
// is kept anywhere: that lives only in the desktop shell's walled-off session, and is cleared when the room closes.

export const ENGINES: { key: string; name: string; url: string; note: string }[] = [
  { key: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={q}', note: 'Can show AI answers at the top; you can turn them off in its settings.' },
  { key: 'google', name: 'Google', url: 'https://www.google.com/search?q={q}', note: 'Shows AI answers at the top of many searches.' },
  { key: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q={q}', note: 'Shows AI answers at the top of many searches.' },
  { key: 'brave', name: 'Brave Search', url: 'https://search.brave.com/search?q={q}', note: 'Can show AI answers at the top; you can turn them off in its settings.' },
  { key: 'startpage', name: 'Startpage', url: 'https://www.startpage.com/do/search?q={q}', note: 'Google\'s results, without tracking you.' },
  { key: 'ecosia', name: 'Ecosia', url: 'https://www.ecosia.org/search?q={q}', note: 'Can show AI answers; plants trees with its earnings.' },
];

export interface TrustedSource { id: string; name: string; url: string; why: string }
interface Prefs { engine: string | null; ownEngine: string; allowed: string[] }

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export class Research {
  constructor(private store: Store, private brain: Brain) {}
  private get<T>(key: string, d: T): T { const r = this.store.db.prepare('SELECT value_json FROM settings WHERE key=?').get(key) as { value_json: string } | undefined; try { return r ? { ...d, ...JSON.parse(r.value_json) } : d; } catch { return d; } }
  private put(key: string, v: unknown) { this.store.db.prepare('INSERT INTO settings(key,value_json) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json').run(key, JSON.stringify(v)); }

  prefs(): Prefs & { engines: typeof ENGINES } { return { ...this.get<Prefs>('research', { engine: null, ownEngine: '', allowed: [] }), engines: ENGINES }; }
  setPrefs(p: Partial<Prefs>) {
    const cur = this.get<Prefs>('research', { engine: null, ownEngine: '', allowed: [] });
    if (p.engine && p.engine !== 'own' && !ENGINES.some((e) => e.key === p.engine)) throw new ValidationError('Choose a search engine from the list, or your own.');
    if (p.ownEngine && !/^https:\/\/\S*\{q\}\S*$/.test(p.ownEngine)) throw new ValidationError('Your own search engine\'s address starts with https:// and has {q} where the search goes.');
    const next = { ...cur, ...p, allowed: [...new Set((p.allowed ?? cur.allowed).map((h) => h.toLowerCase().replace(/^www\./, '')).filter(Boolean))].slice(0, 500) };
    this.put('research', next);
    return this.prefs();
  }
  /** Where a search goes: her engine's address with the words in it. */
  searchUrl(q: string) {
    const p = this.prefs();
    const tpl = p.engine === 'own' ? p.ownEngine : ENGINES.find((e) => e.key === p.engine)?.url;
    if (!tpl) throw new ValidationError('Choose your search engine first.');
    return tpl.replace('{q}', encodeURIComponent(q.trim()));
  }

  // ----- Trusted Sources: one vault for the library; each book pins the ones it uses -----
  sources(projectId?: string) {
    const all = this.get<{ list: TrustedSource[] }>('trusted_sources', { list: [] }).list;
    const pinned = projectId ? this.brain.settings(projectId).pinnedSources : [];
    return { all, pinned: pinned.filter((id) => all.some((s) => s.id === id)) };
  }
  addSource(s: { name: string; url: string; why?: string }, pinTo?: string) {
    const name = s.name.trim(); const url = s.url.trim();
    if (!name) throw new ValidationError('A trusted source needs a name.');
    if (!/^https?:\/\/\S+$/.test(url)) throw new ValidationError('A trusted source\'s address starts with http:// or https://.');
    const list = this.get<{ list: TrustedSource[] }>('trusted_sources', { list: [] }).list;
    const id = `src-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    this.put('trusted_sources', { list: [...list, { id, name: name.slice(0, 120), url: url.slice(0, 600), why: (s.why ?? '').trim().slice(0, 600) }] });
    if (pinTo) this.pin(pinTo, id, true);
    return this.sources(pinTo);
  }
  updateSource(id: string, patch: { name?: string; why?: string }) {
    const list = this.get<{ list: TrustedSource[] }>('trusted_sources', { list: [] }).list.map((s) => (s.id === id ? { ...s, ...(patch.name?.trim() ? { name: patch.name.trim().slice(0, 120) } : {}), ...(patch.why !== undefined ? { why: patch.why.trim().slice(0, 600) } : {}) } : s));
    this.put('trusted_sources', { list });
  }
  removeSource(id: string) {
    this.put('trusted_sources', { list: this.get<{ list: TrustedSource[] }>('trusted_sources', { list: [] }).list.filter((s) => s.id !== id) });
  }
  pin(projectId: string, id: string, on: boolean) {
    const cur = this.brain.settings(projectId).pinnedSources;
    this.brain.updateSettings(projectId, { pinnedSources: on ? [...new Set([...cur, id])] : cur.filter((x) => x !== id) });
    return this.sources(projectId);
  }
  /** The trusted source a page belongs to, by its site. */
  sourceFor(url: string) { const h = host(url); return h ? this.sources().all.find((s) => host(s.url) === h) ?? null : null; }

  /** Keep a clip: the words, where they came from, and when. It goes to the Research list, tied to a record if she chose one. */
  clip(projectId: string, c: { text: string; title: string; url: string; note?: string; tieTo?: string | null }) {
    const text = c.text.trim();
    if (!text) throw new ValidationError('Select the words to clip on the page first.');
    if (!/^https?:\/\/\S+$/.test(c.url)) throw new ValidationError('A clip needs the page it came from.');
    const title = (c.title.trim() || host(c.url)).slice(0, 300);
    const name = `${text.split(/\s+/).slice(0, 8).join(' ')}${text.split(/\s+/).length > 8 ? '…' : ''}`;
    const el = this.brain.createElement(projectId, { kind: 'research', title: name.slice(0, 120), body: text.slice(0, 20_000) });
    const say = (field: string, value: string) => { if (value) this.brain.addStatement({ elementId: el.id as string, field, value, status: 'established', speaker: { kind: 'author' } } as never); };
    say('source_title', title);
    say('source_url', c.url);
    say('clipped_on', new Date().toISOString().slice(0, 10));
    say('trusted_source', this.sourceFor(c.url)?.name ?? '');
    say('why_it_matters', (c.note ?? '').trim().slice(0, 2000));
    if (c.tieTo) this.brain.link(projectId, { fromId: el.id as string, toId: c.tieTo, relation: 'relates_to' as never });
    return { id: el.id as string, title: el.title as string };
  }
}
