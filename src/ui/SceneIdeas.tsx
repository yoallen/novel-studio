import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// Scene Ideas: as many as she wants. Each says where it is headed: Becoming a Scene, Brainstorming,
// Undecided or Set Aside. When one is ready, Make a Scene Card turns it into a card that remembers it.

interface Idea { id: string; title: string; body: string; purpose: string; created_at: string; version: number; card: { id: string; title: string } | null }

export function SceneIdeas({ ctx, onOpen }: { ctx: Ctx; onOpen: (id: string) => void }) {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [purposes, setPurposes] = useState<[string, string][]>([]);
  const [show, setShow] = useState('all');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/scene-ideas`).then((r) => { setIdeas(r.ideas); setPurposes(r.purposes); }).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(e: React.FormEvent) {
    e.preventDefault(); setError('');
    try { await api.post(`/api/projects/${ctx.projectId}/scene-ideas`, { text }); setText(''); await load(); } catch (x) { setError((x as Error).message); }
  }
  async function setPurpose(i: Idea, purpose: string) {
    await api.patch(`/api/elements/${i.id}`, { state: purpose }).catch((x) => setError(x.message));
    await load();
  }
  async function toCard(i: Idea) {
    try { const c = await api.post(`/api/scene-ideas/${i.id}/card`, {}); await load(); onOpen(c.id); } catch (x) { setError((x as Error).message); }
  }
  const nameOf = (k: string) => purposes.find(([p]) => p === k)?.[1] ?? k;
  const shown = (ideas ?? []).filter((i) => show === 'all' || i.purpose === show);
  return (
    <section className="scene-ideas" aria-label="Scene Ideas">
      <form onSubmit={add} className="idea-new">
        <label className="field"><span>A New Scene Idea</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="A moment, an image, a question. A line is enough." rows={3} /></label>
        <button className="btn write" type="submit" disabled={!text.trim()}>Keep This Idea</button>
      </form>
      {error && <div className="notice error small" role="alert">{error}</div>}
      <div className="idea-filter" role="tablist" aria-label="Show">
        {[['all', 'All Ideas'] as [string, string], ...purposes].map(([k, l]) => (
          <button key={k} role="tab" className="btn" aria-selected={show === k} onClick={() => setShow(k)}>{l}{ideas ? ` (${k === 'all' ? ideas.length : ideas.filter((i) => i.purpose === k).length})` : ''}</button>
        ))}
      </div>
      {ideas && shown.length === 0 && <p className="muted">{show === 'all' ? 'Your first scene idea goes in the box above.' : `No ideas are marked ${nameOf(show)} yet.`}</p>}
      <ul className="idea-list">
        {shown.map((i) => (
          <li key={i.id} className="idea">
            <button className="idea-title" onClick={() => onOpen(i.id)}>{i.title}</button>
            {i.body && i.body !== i.title && <p className="idea-body">{i.body}</p>}
            <div className="idea-purpose" role="group" aria-label={`Where "${i.title}" Is Headed`}>
              {purposes.map(([k, l]) => <button key={k} className="btn link small" aria-pressed={i.purpose === k} onClick={() => void setPurpose(i, k)}>{l}</button>)}
            </div>
            <div className="idea-card">
              {i.card ? <>Became the scene card <button className="btn link small" onClick={() => onOpen(i.card!.id)}>{i.card.title}</button></>
                : i.purpose === 'becoming' ? <button className="btn small" onClick={() => void toCard(i)}>Make a Scene Card</button> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
