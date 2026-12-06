import { useEffect, useRef, useState } from 'react';
import { ProposalSection } from './Press';
import { V } from './vocab';
import { api } from './api';
import type { Ctx } from './App';
import { BRAND } from '../brand';

// The Pitch Kit: the logline, the synopsis and the blurb, in her words. Each is kept in the Story World, and the
// kit points out what has changed in the story since she wrote it. It coaches; it never writes them for her.

interface Changes { count: number; decided: { id: string; title: string; field: string; when: string }[]; added: { id: string; title: string; kind: string }[]; chapters: number; gone: string[] }
interface Piece { key: 'logline' | 'synopsis' | 'blurb'; name: string; also: string; teach: string; min: number; max: number; text: string; status: string | null; madeAt: string | null; words: number; sentences: number; changes: Changes | null }

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

export function PitchKit({ ctx }: { ctx: Ctx }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/pitch`).then((k) => setPieces(k.pieces)).catch((e) => setError(e.message)); }, [ctx.projectId]);
  return (
    <div className="scroll"><div className="content pitch-kit">
      <h1>The Pitch Kit</h1>
      <p className="lead muted desk-lead">The words that sell your book: a logline, a synopsis and a blurb. You write them; {BRAND.name} keeps them in step as the book changes, and tells you when the story has moved on since you wrote one.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      {!pieces ? <p className="muted">Gathering…</p> : pieces.map((p) => <PieceEditor key={p.key} ctx={ctx} piece={p} onChange={(k) => setPieces(k)} />)}
      {V().kind === 'nonfiction' && <ProposalSection ctx={ctx} />}
    </div></div>
  );
}

function PieceEditor({ ctx, piece, onChange }: { ctx: Ctx; piece: Piece; onChange: (k: Piece[]) => void }) {
  const [text, setText] = useState(piece.text);
  const [state, setState] = useState<'' | 'saving' | 'saved'>('');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(text);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  function edit(v: string) {
    setText(v); latest.current = v; setState(''); ctx.setSaveState({ state: 'unsaved' });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      setState('saving'); ctx.setSaveState({ state: 'saving' });
      try { const k = await api.put(`/api/projects/${ctx.projectId}/pitch`, { key: piece.key, text: latest.current }); onChange(k.pieces); setState('saved'); ctx.setSaveState({ state: 'saved' }); }
      catch (e) { ctx.setSaveState({ state: 'error', message: (e as Error).message }); setState(''); }
    }, 900);
  }
  async function checked() { const k = await api.post(`/api/projects/${ctx.projectId}/pitch/checked`, { key: piece.key }); onChange(k.pieces); }
  const range = words === 0 ? '' : words < piece.min ? `Short of the usual ${piece.min} to ${piece.max} words.` : words > piece.max ? `Longer than the usual ${piece.min} to ${piece.max} words.` : `Within the usual ${piece.min} to ${piece.max} words.`;
  const ch = piece.changes;
  const id = `pitch-${piece.key}`;
  return (
    <section className="pitch-piece" aria-labelledby={id}>
      <h2 id={id}>{piece.name}</h2>
      <p className="small muted pitch-teach">{piece.teach}</p>
      {piece.key !== 'blurb' && <p className="small faint">The same words as <strong>{piece.also}</strong> in your Story World: change one and the other changes too.</p>}
      {ch && ch.count > 0 && (
        <div className="pitch-changes" role="note">
          <p><strong>The story has moved on since you wrote this.</strong> {piece.madeAt && <span className="muted small">Written {day(piece.madeAt)}.</span>}</p>
          <ul>
            {ch.decided.map((d, i) => <li key={`d${i}`}>You decided {d.title}'s {d.field.toLowerCase()}, {day(d.when)}.</li>)}
            {ch.added.map((a) => <li key={a.id}>A new {a.kind}: {a.title}.</li>)}
            {ch.chapters > 0 && <li>{ch.chapters === 1 ? 'A new chapter' : `${ch.chapters} new chapters`} in the book.</li>}
            {ch.gone.map((g) => <li key={g}>{g} is named here, but that record is gone from your Story Brain.</li>)}
          </ul>
          <p className="small">Read it again against the story. If it still holds, say so and these notes clear. <button className="btn small" onClick={() => void checked()}>It Still Holds</button></p>
        </div>
      )}
      <textarea className="pitch-text" aria-label={piece.name} rows={piece.key === 'logline' ? 3 : piece.key === 'blurb' ? 8 : 16} value={text} onChange={(e) => edit(e.target.value)} placeholder={piece.key === 'logline' ? 'One sentence: who, what they want, what stands in the way.' : piece.key === 'blurb' ? 'The hook, the trouble, the stakes, a question.' : 'The whole story, beginning to end, in the present tense.'} />
      <p className="small pitch-count"><span>{words.toLocaleString()} {words === 1 ? 'word' : 'words'}{piece.key === 'logline' && piece.sentences > 1 ? `, ${piece.sentences} sentences: a logline is one` : ''}.</span> <span className="muted">{range}</span> {state === 'saved' && <span className="faint">Saved.</span>}</p>
    </section>
  );
}
