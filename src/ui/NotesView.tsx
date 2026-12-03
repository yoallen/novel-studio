import { HAS_AI } from '../edition';
import { Pages } from './Pages';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { aiName } from '../core/io/chat-exports';
import { RefText } from './RefText';

// Questions I Have, Things and Ideas I'm Thinking About, and the capture inbox (R-A-047 to R-A-050).
// Set aside means kept, never deleted. Questions the assistant raised wait apart from hers until she
// adopts them, so nothing is filed under her name that she did not ask (R-A-029).
const GROUPS = [
  { kind: 'question', title: 'Questions I Have', short: 'Questions', states: [['open', 'Open'], ['answered', 'Answered'], ['not_relevant', 'No Longer Relevant']] },
  { kind: 'idea', title: "Things and Ideas I'm Thinking About", short: 'Ideas', states: [['considering', 'Considering'], ['adopted', 'Adopted'], ['set_aside', 'Set Aside']] },
  { kind: 'thought', title: 'Captured Thoughts', short: 'Captured Thoughts', states: [['inbox', 'Not Filed Yet'], ['filed', 'Filed']] },
] as const;

export function NotesView({ ctx, embedded, onOpen }: { ctx: Ctx; embedded?: boolean; onOpen?: (id: string) => void }) {
  const [items, setItems] = useState<Record<string, any[]>>({});
  const [show, setShow] = useState<Record<string, string>>({ question: 'open', idea: 'considering', thought: 'inbox' });
  const [error, setError] = useState('');
  // Answering a question: the answer is written right where she marks it answered.
  const [answering, setAnswering] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');

  const load = useCallback(async () => {
    try {
      const out: Record<string, any[]> = {};
      for (const g of GROUPS) out[g.kind] = (await api.get(`/api/projects/${ctx.projectId}/elements?kind=${g.kind}`)).map((e: any) => ({ ...e, attrs: JSON.parse(e.attrs_json || '{}') }));
      setItems(out);
    } catch (e) { setError((e as Error).message); }
  }, [ctx.projectId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const f = () => void load(); window.addEventListener('ns-captured', f); return () => window.removeEventListener('ns-captured', f); }, [load]);

  async function run(p: Promise<unknown>) { try { await p; await load(); } catch (e) { setError((e as Error).message); } }
  const suggested = (items.question ?? []).filter((q) => q.attrs.suggested && q.state === 'open');
  async function markAnswered(n: any) {
    const text = answer.trim();
    // With an answer, it is kept as decided on the question (which moves it to Answered); without one, it simply moves.
    if (text) await run(api.post(`/api/elements/${n.id}/statements`, { field: 'answer', value: text, status: 'established' }));
    await run(api.patch(`/api/elements/${n.id}`, { state: 'answered' }));
    setAnswering(null); setAnswer('');
  }
  
  const body = (
    <>
      <h1>Questions and Ideas</h1>
      {error && <div className="notice error">{error}</div>}
      <Pages storeKey={`notes:${ctx.projectId}`} label="Questions and Ideas" pages={[...GROUPS.map((g) => {
        const all = (items[g.kind] ?? []).filter((x) => !x.attrs.suggested);
        const list = all.filter((x) => x.state === show[g.kind]);
        const page = (
          <section key={g.kind} id={`notes-${g.kind}`} className="notes-group">
            <h2>{g.title}</h2>
            <div className="row" role="tablist" style={{ marginBottom: '0.5rem' }}>
              {g.states.map(([k, label]) => (
                <button key={k} role="tab" aria-selected={show[g.kind] === k} className={'btn small' + (show[g.kind] === k ? '' : ' link')} onClick={() => setShow({ ...show, [g.kind]: k })}>
                  {label} ({all.filter((x) => x.state === k).length})
                </button>
              ))}
            </div>
            {list.length === 0 ? <p className="muted small">Nothing here.</p> : (
              <ul className="list">
                {list.map((n) => (
                  <li key={n.id}>
                    <div className="st" data-s={g.kind === 'question' && n.state === 'open' ? 'unanswered' : n.state === 'adopted' || n.state === 'answered' ? 'established' : 'developing'} style={{ whiteSpace: 'pre-wrap' }}>
                      {onOpen ? <button className="btn link" style={{ textAlign: 'left', whiteSpace: 'pre-wrap' }} onClick={() => onOpen(n.id)}><RefText text={n.body || n.title} inert /></button> : <RefText text={n.body || n.title} projectId={ctx.projectId} />}
                    </div>
                    <div className="row small" style={{ marginTop: '0.3rem' }}>
                      <span className="faint">{new Date(n.created_at).toLocaleDateString()}{n.attrs.urgency === 'now' ? ', needed to keep writing' : ''}{n.attrs.origin === 'assistant' ? `, from a conversation (${aiName(n.attrs.origin_name)})` : n.attrs.conversation_id ? ', from a conversation' : ''}</span>
                      {g.states.filter(([k]) => k !== n.state).map(([k, label]) => <button key={k} className="btn small" aria-expanded={g.kind === 'question' && k === 'answered' ? answering === n.id : undefined}
                        onClick={() => { if (g.kind === 'question' && k === 'answered') { setAnswering(answering === n.id ? null : n.id); setAnswer(''); } else void run(api.patch(`/api/elements/${n.id}`, { state: k })); }}>{label}</button>)}
                      {g.kind === 'question' && answering === n.id && (
                        <form className="answer-form" onSubmit={(e) => { e.preventDefault(); void markAnswered(n); }}>
                          <label className="field"><span>The Answer</span><textarea rows={2} autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Optional. It is kept on the question as decided." /></label>
                          <div className="row"><button className="btn small write" type="submit">Mark Answered</button><button className="btn link small" type="button" onClick={() => setAnswering(null)}>Cancel</button></div>
                        </form>
                      )}
                      {g.kind === 'thought' && <><button className="btn small" onClick={() => void run(api.post(`/api/elements/${n.id}/refile`, { kind: 'question' }))}>Make It a Question</button><button className="btn small" onClick={() => void run(api.post(`/api/elements/${n.id}/refile`, { kind: 'idea' }))}>Make It an Idea</button></>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
        return { title: `${g.short} (${all.filter((x) => x.state === g.states[0][0]).length})`, filled: all.length > 0, content: page };
      }),
      { title: `Questions an AI Raised (${suggested.length})`, hidden: !HAS_AI || suggested.length === 0, filled: suggested.length > 0, content: (
        <section id="notes-suggested" className="notes-group">
          <h2>Questions an AI Raised</h2>
          {HAS_AI && <p className="muted small">From the Sounding Board, or from a chat you brought in. These are not yours until you adopt them.</p>}
          <ul className="list">
            {suggested.map((n) => (
              <li key={n.id}>
                <div className="st" data-s="proposed" style={{ whiteSpace: 'pre-wrap' }}>{n.body || n.title}</div>
                <div className="row small" style={{ marginTop: '0.3rem' }}>
                  <button className="btn small" onClick={() => void run(api.patch(`/api/elements/${n.id}`, { attrs: { suggested: false, adopted_by: 'author' } }))}>Make It One of My Questions</button>
                  <button className="btn small" onClick={() => void run(api.patch(`/api/elements/${n.id}`, { state: 'not_relevant' }))}>Not Relevant</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) },
      ]} />
    </>
  );
  return embedded ? body : <div className="scroll"><div className="content">{body}</div></div>;
}
