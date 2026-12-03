// Also Called (Yolanda, 2026-12-02): every other name a character goes by, who uses it, and how.
// A nickname, a title, a name only one person uses, how a group says it, or something one character says about them.
// The name finder, the Cast, Read It Back and the Sounding Board all know each name means this character.
import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { told } from './brainAdd';

interface Name { name: string; whoId: string | null; who: string; how: string }
const BLANK: Name = { name: '', whoId: null, who: '', how: '' };
const OTHER = '__other__';

export function AlsoCalled({ ctx, el, tick }: { ctx: Ctx; el: { id: string; title: string }; tick?: unknown }) {
  const [list, setList] = useState<Name[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<Name>(BLANK);
  const [whoOther, setWhoOther] = useState(false);
  const [chars, setChars] = useState<{ id: string; title: string }[]>([]);
  const [error, setError] = useState('');

  useEffect(() => { api.get(`/api/elements/${el.id}/also-called`).then(setList).catch(() => setList([])); }, [el.id, tick]);
  useEffect(() => {
    if (editing === null) return;
    api.get(`/api/projects/${ctx.projectId}/elements`).then((x: any[]) => setChars(x.filter((c) => c.kind === 'character' && c.id !== el.id).map((c) => ({ id: c.id, title: c.title })))).catch(() => {});
  }, [editing, ctx.projectId, el.id]);

  function open(i: number) {
    const d = i < list.length ? list[i]! : BLANK;
    setDraft({ ...d }); setWhoOther(!d.whoId && !!d.who); setEditing(i); setError('');
  }
  async function save(next: Name[]) {
    try { setList(await api.put(`/api/elements/${el.id}/also-called`, { list: next })); setEditing(null); }
    catch (e) { setError((e as Error).message); }
  }
  function keep(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) { setError('Write the name first.'); return; }
    const next = [...list];
    if (editing! < list.length) next[editing!] = draft; else next.push(draft);
    void save(next).then(() => { if (editing! >= list.length) told(`${draft.name.trim()} is on ${el.title}'s Also Called.`); });
  }

  return (
    <section className="also-called" aria-label="Also Called">
      <h2>Also Called</h2>
      <p className="small muted">Every other name {el.title} goes by, and who uses it. When it reads your pages, the program knows each one means {el.title}.</p>
      {list.length > 0 && (
        <table className="also-table">
          <thead><tr><th scope="col">The Name</th><th scope="col">Who Uses It</th><th scope="col">How</th></tr></thead>
          <tbody>
            {list.map((n, i) => (
              <tr key={n.name}>
                <td><button className="btn link also-name" onClick={() => open(i)} title="Change or remove this name">{n.name}</button></td>
                <td>{n.who}</td>
                <td className="muted">{n.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing !== null ? (
        <form className="also-form" onSubmit={keep}>
          <label className="field"><span>The Name</span><input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus /></label>
          <label className="field"><span>Who Uses It</span>
            <select value={whoOther ? OTHER : draft.whoId ?? ''} onChange={(e) => {
              const v = e.target.value;
              if (v === OTHER) { setWhoOther(true); setDraft({ ...draft, whoId: null }); }
              else { setWhoOther(false); setDraft({ ...draft, whoId: v || null, who: chars.find((c) => c.id === v)?.title ?? '' }); }
            }}>
              <option value="">Anyone, or no one in particular</option>
              {chars.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              <option value={OTHER}>Someone else (write it in)</option>
            </select>
          </label>
          {whoOther && <label className="field"><span>Who</span><input type="text" value={draft.who} onChange={(e) => setDraft({ ...draft, who: e.target.value })} placeholder="For example: The neighbors" /></label>}
          <label className="field"><span>How</span><input type="text" value={draft.how} onChange={(e) => setDraft({ ...draft, how: e.target.value })} placeholder="When, or in what spirit" /></label>
          <div className="row">
            <button className="btn small write" type="submit">Keep This Name</button>
            {editing < list.length && <button type="button" className="btn small" onClick={() => void save(list.filter((_, j) => j !== editing))}>Remove It</button>}
            <button type="button" className="btn link small" onClick={() => { setEditing(null); setError(''); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="row also-add"><button className="btn small" onClick={() => open(list.length)}>{list.length ? 'Add Another Name' : 'Add a Name'}</button></div>
      )}
      {error && <p className="notice error small" role="alert">{error}</p>}
    </section>
  );
}
