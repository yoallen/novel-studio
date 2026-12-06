import { useEffect, useState } from 'react';
import { api } from './api';

// The Dictionary and Thesaurus beside the page. Built in: WordNet, offline, with no ads. Online, if she turns it
// on: Wiktionary, shown in these same pages. Any other site she adds opens in her own browser.

interface Meaning { pos: string; definition: string; examples: string[]; words: string[]; similar: string[]; opposites: string[]; broader: string[] }
interface Tools { first: 'wordnet' | 'wiktionary'; online: boolean; sites: { name: string; url: string }[] }
type Result = { source: 'wordnet'; word: string; found: string | null; meanings: Meaning[] } | { source: 'wiktionary'; word: string; meanings: { pos: string; definitions: { definition: string; examples: string[] }[] }[] };

/** Ask the Writing Room to open the Dictionary and Thesaurus at a word. */
export const lookUpWord = (word: string) => window.dispatchEvent(new CustomEvent('ns-lookup', { detail: word }));

export function WordsPanel({ start, onClose }: { start: string; onClose: () => void }) {
  const [tools, setTools] = useState<Tools>({ first: 'wordnet', online: false, sites: [] });
  const [q, setQ] = useState(start);
  const [source, setSource] = useState<'wordnet' | 'wiktionary'>('wordnet');
  const [r, setR] = useState<Result | null>(null);
  const [mode, setMode] = useState<'look' | 'tip'>('look');
  const [tip, setTip] = useState(''); const [tips, setTips] = useState<{ word: string; pos: string; definition: string }[] | null>(null);
  const [tryFirst, setTryFirst] = useState(() => { try { return localStorage.getItem('ns-try-first') === 'on'; } catch { return false; } });
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [setup, setSetup] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/api/word-tools').then((t: Tools) => { setTools(t); setSource(t.online ? t.first : 'wordnet'); }).catch(() => {}); }, []);
  const look = async (w = q, s = source) => {
    if (!w.trim()) return;
    setErr(''); setShown(new Set());
    try { setR(await api.get(`/api/words/look-up?word=${encodeURIComponent(w.trim())}&source=${s}`)); } catch (e) { setErr((e as Error).message); setR(null); }
  };
  useEffect(() => { setQ(start); if (start) { setMode('look'); void look(start); } }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveTools = async (t: Tools) => { setErr(''); try { setTools(await api.put('/api/word-tools', t)); } catch (e) { setErr((e as Error).message); } };
  const pickWord = (w: string) => { setQ(w); setMode('look'); void look(w); };
  const chip = (w: string) => <button key={w} className="chip word-chip" onClick={() => pickWord(w)}>{w}</button>;
  const site = (u: string, w: string) => u.replace('{word}', encodeURIComponent(w.trim()));

  return (
    <div className="words">
      <div className="pad-head"><h2>Dictionary and Thesaurus</h2><button className="btn link small" onClick={onClose}>Close</button></div>
      <nav className="pad-tabs small" aria-label="Dictionary and Thesaurus">
        <button className="btn link small" aria-current={mode === 'look' ? 'page' : undefined} onClick={() => setMode('look')}>Look Up a Word</button>
        <button className="btn link small" aria-current={mode === 'tip' ? 'page' : undefined} onClick={() => setMode('tip')}>Tip of My Tongue</button>
      </nav>
      {err && <div className="notice error small" role="alert">{err}</div>}
      {mode === 'look' && (<>
        <form className="row words-ask" onSubmit={(e) => { e.preventDefault(); void look(); }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="A Word to Look Up" placeholder="A word" />
          <button className="btn" type="submit">Look Up</button>
        </form>
        <div className="row small words-source" role="group" aria-label="Where to Look">
          <label className="choice-pill"><input type="radio" checked={source === 'wordnet'} onChange={() => { setSource('wordnet'); void look(q, 'wordnet'); }} />Built-In Dictionary</label>
          {tools.online && <label className="choice-pill"><input type="radio" checked={source === 'wiktionary'} onChange={() => { setSource('wiktionary'); void look(q, 'wiktionary'); }} />Wiktionary</label>}
          {tools.sites.map((x) => <a key={x.name} className="btn link small" href={q.trim() ? site(x.url, q) : undefined} target="_blank" rel="noreferrer">{x.name}, in My Browser</a>)}
        </div>
        <label className="row small words-try"><input type="checkbox" checked={tryFirst} onChange={(e) => { setTryFirst(e.target.checked); try { localStorage.setItem('ns-try-first', e.target.checked ? 'on' : 'off'); } catch { /* fine */ } }} />Let Me Try First <span className="muted">(other words stay folded until you ask)</span></label>
        {r?.source === 'wordnet' && (r.found === null ? <p className="small muted">"{r.word}" is not in the built-in dictionary. Check the spelling{tools.online ? ', or try Wiktionary' : ''}.</p> : (
          <section aria-label={`Meanings of ${r.found}`} className="words-list">
            <h3 className="words-word">{r.found}</h3>
            {r.meanings.map((m, i) => {
              const others = [...m.words, ...m.similar];
              return (
                <div key={i} className="words-meaning">
                  <p><span className="words-pos">{m.pos}</span> {m.definition}</p>
                  {m.examples.map((x) => <p key={x} className="words-example">"{x}"</p>)}
                  {(others.length > 0 || m.opposites.length > 0) && (tryFirst && !shown.has(i)
                    ? <button className="btn link small" onClick={() => setShown(new Set(shown).add(i))}>Show Other Words</button>
                    : <>{others.length > 0 && <div className="words-others"><span className="small muted">Other Words</span> {others.map(chip)}</div>}
                      {m.opposites.length > 0 && <div className="words-others"><span className="small muted">Opposites</span> {m.opposites.map(chip)}</div>}
                      {m.broader.length > 0 && <div className="words-others"><span className="small muted">Broader</span> {m.broader.slice(0, 4).map(chip)}</div>}</>)}
                </div>
              );
            })}
            <p className="small faint">From WordNet 3.1, Princeton University, built in.</p>
          </section>
        ))}
        {r?.source === 'wiktionary' && (r.meanings.length === 0 ? <p className="small muted">Wiktionary has no entry for "{r.word}".</p> : (
          <section aria-label={`Meanings of ${r.word}`} className="words-list">
            <h3 className="words-word">{r.word}</h3>
            {r.meanings.map((m, i) => <div key={i} className="words-meaning"><p className="words-pos">{m.pos}</p>{m.definitions.slice(0, 6).map((x, k) => <div key={k}><p>{x.definition}</p>{x.examples.map((e) => <p key={e} className="words-example">"{e}"</p>)}</div>)}</div>)}
            <p className="small faint">From Wiktionary, the free dictionary, shared under CC BY-SA.</p>
          </section>
        ))}
      </>)}
      {mode === 'tip' && (<>
        <p className="small muted">Describe the word you are reaching for, in a few words of your own. Every word whose meaning holds them all is listed.</p>
        <form className="row words-ask" onSubmit={(e) => { e.preventDefault(); if (tip.trim()) api.get(`/api/words/tip?q=${encodeURIComponent(tip)}`).then(setTips).catch((x) => setErr(x.message)); }}>
          <input type="search" value={tip} onChange={(e) => setTip(e.target.value)} aria-label="What the Word Means" placeholder="tower light ships" />
          <button className="btn" type="submit">Find It</button>
        </form>
        {tips && (tips.length === 0 ? <p className="small muted">Nothing holds all of those. Try fewer words.</p> : <ul className="words-tips">{tips.map((t, i) => <li key={i}><button className="btn link" onClick={() => pickWord(t.word)}>{t.word}</button> <span className="small muted">{t.pos}: {t.definition}</span></li>)}</ul>)}
      </>)}
      <details className="words-tools" open={setup} onToggle={(e) => setSetup((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Your Word Tools</summary>
        <p className="small muted">The built-in dictionary works without the internet and has no ads. Wiktionary is online, free and has no ads; its words show here, in these same pages. A site you add opens in your own browser, ads and all.</p>
        <label className="row small"><input type="checkbox" checked={tools.online} onChange={(e) => void saveTools({ ...tools, online: e.target.checked, first: e.target.checked ? tools.first : 'wordnet' })} />Use Wiktionary Too (Online)</label>
        {tools.online && <label className="row small">Look First In <select value={tools.first} onChange={(e) => void saveTools({ ...tools, first: e.target.value as Tools['first'] })}><option value="wordnet">The Built-In Dictionary</option><option value="wiktionary">Wiktionary</option></select></label>}
        <SiteForm sites={tools.sites} onSave={(sites) => void saveTools({ ...tools, sites })} />
      </details>
    </div>
  );
}

function SiteForm({ sites, onSave }: { sites: Tools['sites']; onSave: (s: Tools['sites']) => void }) {
  const [name, setName] = useState(''); const [url, setUrl] = useState('');
  return (
    <div className="words-sites">
      {sites.length > 0 && <ul>{sites.map((x) => <li key={x.name} className="small">{x.name} <button className="btn link small" onClick={() => onSave(sites.filter((y) => y !== x))}>Remove</button></li>)}</ul>}
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim() && url.includes('{word}')) { onSave([...sites, { name: name.trim(), url: url.trim() }]); setName(''); setUrl(''); } }}>
        <label className="field"><span>A Site of Your Own</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Merriam-Webster" /></label>
        <label className="field"><span>Its Address, With {'{word}'} Where the Word Goes</span><input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.merriam-webster.com/dictionary/{word}" /></label>
        <button className="btn small" type="submit" disabled={!name.trim() || !url.includes('{word}')}>Add the Site</button>
      </form>
    </div>
  );
}
