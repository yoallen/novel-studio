import { useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// The Style Sheet: how this book spells, capitalizes and names things. Its words join This Book's Words, so
// the spelling check never marks them, and Self-Editing on The Editor's Desk finds where the book breaks a rule.
interface Rule { word: string; rule: string; never: string[] }

export function StyleSheetView({ ctx }: { ctx: Ctx }) {
  const sheet: Rule[] = ctx.settings?.styleSheet ?? [];
  const bookWords: string[] = ctx.settings?.bookWords ?? [];
  const [word, setWord] = useState(''); const [rule, setRule] = useState(''); const [never, setNever] = useState('');
  const [err, setErr] = useState('');
  const save = async (patch: Record<string, unknown>) => { setErr(''); try { await api.patch(`/api/projects/${ctx.projectId}/settings`, patch); await ctx.refreshProject(); } catch (e) { setErr((e as Error).message); } };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim()) return;
    const r = { word: word.trim(), rule: rule.trim(), never: never.split(/[,;]+/).map((x) => x.trim().replace(/^["“]|["”]$/g, '')).filter(Boolean).slice(0, 12) };
    setWord(''); setRule(''); setNever('');
    await save({ styleSheet: [...sheet.filter((x) => x.word.toLowerCase() !== r.word.toLowerCase()), r].sort((a, b) => a.word.localeCompare(b.word)) });
  };
  return (
    <div className="style-sheet">
      <h2>Style Sheet</h2>
      <p className="muted">How this book spells, capitalizes and names things. Words on the style sheet join This Book's Words, so the spelling check never marks them. Self-Editing on The Editor's Desk finds any place the book breaks its own rule.</p>
      {err && <div className="notice error" role="alert">{err}</div>}
      {sheet.length === 0 ? <p className="small muted">Nothing on the style sheet yet. Add the first word below.</p> : (
        <table className="style-table">
          <thead><tr><th scope="col">Word</th><th scope="col">The Rule</th><th scope="col">Never Written As</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>{sheet.map((r) => (
            <tr key={r.word}>
              <td className="style-word">{r.word}</td><td>{r.rule}</td><td>{r.never.length ? r.never.map((n) => `"${n}"`).join(', ') : <span className="faint">None</span>}</td>
              <td><button className="btn link small" aria-label={`Remove ${r.word}`} onClick={() => void save({ styleSheet: sheet.filter((x) => x !== r) })}>Remove</button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <form className="style-add" onSubmit={(e) => void add(e)} aria-label="Add a Word">
        <h3>Add a Word</h3>
        <label className="field"><span>Word, As This Book Writes It</span><input type="text" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Gull Point Light" /></label>
        <label className="field"><span>The Rule (Optional)</span><input type="text" value={rule} onChange={(e) => setRule(e.target.value)} placeholder="Always capitalized" /></label>
        <label className="field"><span>Never Written As (Optional, Separated by Commas)</span><input type="text" value={never} onChange={(e) => setNever(e.target.value)} placeholder="Gull Point lighthouse" /></label>
        <button className="btn write" type="submit" disabled={!word.trim()}>Add to the Style Sheet</button>
      </form>
      <section className="section" aria-label="This Book's Words">
        <h3>This Book's Words</h3>
        <p className="small muted">Words the spelling check accepts in this book only: names, places and words you made up. Add one by right-clicking it on the page. The style sheet's words count too.</p>
        {bookWords.length === 0 ? <p className="small faint">None yet.</p> : <div className="row small">{bookWords.map((w) => <span key={w} className="chip">{w} <button className="btn link small" aria-label={`Take ${w} off This Book's Words`} onClick={() => void save({ bookWords: bookWords.filter((x) => x !== w) })}>Remove</button></span>)}</div>}
      </section>
    </div>
  );
}
