// Add to Story Brain from the page (Ctrl+Shift+A or right-click on selected words): the box that files words
// from her pages as a new record or onto an existing one, in pencil. Developer Guide: "The Story Brain".
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Ctx } from './App';
import { api } from './api';
import { statusWord } from './status';
import { templateFor, KIND_LABELS } from '../core/templates';
import { addRecord, addToField, capture, type BornIn } from './brainAdd';

// Kinds a writer adds words to from the page. Notes, questions and the plan's own cards are not offered.
const NOT_OFFERED = new Set(['question', 'idea', 'thought', 'note', 'scene_plan', 'storyworld', 'interview', 'act', 'sequence']);

/** The box over the page: selected words, added to the Story Brain in one or two clicks. */
export function AddToBrain({ ctx, text, at, bornIn, onClose }: { ctx: Ctx; text: string; at: { left: number; top: number }; bornIn: BornIn | null; onClose: () => void }) {
  const [step, setStep] = useState<'main' | 'thing' | 'record' | 'note'>('main');
  const [records, setRecords] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('');
  const [chosen, setChosen] = useState<any>(null);
  const [field, setField] = useState('');
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const name = text.trim();
  const short = name.length > 40 ? `${name.slice(0, 40)}…` : name;
  // A name is a few words. A sentence can still go on a record or become a question, but not a record's name.
  const nameLike = name.length <= 60 && !/[.!?]\s/.test(name) && name.split(/\s+/).length <= 6;

  useEffect(() => { box.current?.querySelector<HTMLElement>('button, input, select')?.focus(); }, [step]);
  useEffect(() => {
    if (step !== 'record' || records) return;
    api.get(`/api/projects/${ctx.projectId}/elements`).then((l: any[]) => setRecords(l.filter((e) => !NOT_OFFERED.has(e.kind)))).catch((e) => setError(e.message));
  }, [step, records, ctx.projectId]);
  const shown = useMemo(() => (records ?? []).filter((e) => !filter.trim() || String(e.title).toLowerCase().includes(filter.trim().toLowerCase())).slice(0, 8), [records, filter]);
  const fields = chosen ? templateFor(chosen.kind).filter((f) => !f.private) : [];

  async function run(f: () => Promise<unknown>) {
    setError('');
    try { await f(); onClose(); } catch (e) { setError((e as Error).message); }
  }
  const keep = (k: 'character' | 'location' | 'object') => run(() => addRecord(ctx.projectId, k, name, bornIn));

  return (
    <div className="add-brain" role="dialog" aria-label="Add to Story Brain" ref={box} style={{ left: at.left, top: at.top }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <p className="add-brain-head">Add to Story Brain</p>
      <p className="small muted add-brain-words">&ldquo;{short}&rdquo;</p>
      {error && <p className="small notice error" role="alert">{error}</p>}
      {step === 'main' && (
        <div className="add-brain-choices">
          {nameLike && <button className="btn write" onClick={() => void keep('character')}>New Character: {short}</button>}
          {nameLike && <button className="btn" onClick={() => setStep('thing')}>New Place or Object: {short}</button>}
          <button className="btn" onClick={() => setStep('record')}>Add to a Record I Already Have</button>
          <button className="btn" onClick={() => setStep('note')}>A Question or an Idea</button>
          <button className="btn link small" onClick={() => void run(() => capture(ctx.projectId, bornIn?.sceneId ?? null, name, 'thought'))}>Decide Later</button>
        </div>
      )}
      {step === 'thing' && (
        <div className="add-brain-choices">
          <button className="btn write" onClick={() => void keep('location')}>A Place: {short}</button>
          <button className="btn" onClick={() => void keep('object')}>An Object: {short}</button>
          <button className="btn link small" onClick={() => setStep('main')}>Back</button>
        </div>
      )}
      {step === 'note' && (
        <div className="add-brain-choices">
          <button className="btn write" onClick={() => void run(() => capture(ctx.projectId, bornIn?.sceneId ?? null, name, 'question'))}>A Question</button>
          <button className="btn" onClick={() => void run(() => capture(ctx.projectId, bornIn?.sceneId ?? null, name, 'idea'))}>An Idea</button>
          <button className="btn link small" onClick={() => setStep('main')}>Back</button>
        </div>
      )}
      {step === 'record' && (
        <div className="add-brain-choices">
          {!chosen ? (
            <>
              <label className="field"><span>Which Record?</span>
                <input type="text" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type part of its name" /></label>
              {records === null ? <p className="small muted">Loading your records…</p>
                : shown.length === 0 ? <p className="small muted">No record by that name.</p>
                : <ul className="add-brain-list">{shown.map((e) => <li key={e.id}><button className="btn link" onClick={() => { setChosen(e); setField(''); }}>{e.title}</button> <span className="faint small">{KIND_LABELS[e.kind]?.label ?? e.kind}</span></li>)}</ul>}
            </>
          ) : (
            <>
              <p className="small" style={{ margin: 0 }}><strong>{chosen.title}</strong> <button className="btn link small" onClick={() => setChosen(null)}>Choose Another</button></p>
              <label className="field"><span>Which Field?</span>
                <select value={field} onChange={(e) => setField(e.target.value)}>
                  <option value="">Choose a Field</option>
                  {fields.map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}
                </select></label>
              <button className="btn write" disabled={!field} onClick={() => void run(() => addToField(chosen, fields.find((f) => f.field === field)!, name, bornIn))}>Add It</button>
            </>
          )}
          <button className="btn link small" onClick={() => setStep('main')}>Back</button>
        </div>
      )}
      <p className="small faint add-brain-foot">Comes in as {statusWord(ctx.settings, 'developing')}{bornIn ? ', with this scene as where it began' : ''}.</p>
    </div>
  );
}
