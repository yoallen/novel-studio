import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// Grow Your Story: the Snowflake Method, step by step. Each step is real writing about the story, and each
// lands where it belongs (the Story World, the characters, the scene ideas and cards), in pencil until she
// inks it. She can go back to any step at any time; a later step often changes an earlier one.

type V = { text: string; decided: boolean };
interface State { world: Record<string, V>; characters: ({ id: string; title: string } & Record<string, any>)[]; cards: { id: string; title: string; purpose: V }[]; ideas: number }

const STEPS: { n: number; name: string; lands: string; teach: string; why: string; mistake: string; example: string }[] = [
  { n: 1, name: 'One Sentence', lands: 'The One Sentence, in the Story World', teach: 'Say the whole book in one sentence of about twenty-five words: who, what they want, and what stands in the way.', why: 'A sentence this small makes you find the center of the story. Everything you grow later grows from it.', mistake: 'Packing in every subplot. Leave out names that need explaining, and keep only the central trouble.', example: 'A lighthouse keeper\'s daughter must learn who sent the empty boat before the town buries the truth with her father.' },
  { n: 2, name: 'One Paragraph', lands: 'The One Paragraph, in the Story World', teach: 'Grow the sentence into five: the setup, three disasters, and the ending.', why: 'Three disasters give the book a spine: the first ends the beginning, the second turns the middle, the third forces the end.', mistake: 'Disasters that are only bad luck. Each should come from the characters\' own choices.', example: 'Marisol keeps the Gull Point light alone (setup). An empty boat washes onto her rocks, and the man found near it is dead (first disaster). The harbor board votes to automate the light (second). She learns Cyrus sent the boat, and why (third). She rows out into the storm to bring Ana back, and lets her stay (ending).' },
  { n: 3, name: 'The Characters, in Brief', lands: "Each character's record: storyline, goal, ambition, conflict, epiphany", teach: 'For each major character: their storyline in one sentence, what they want (their goal), why (their ambition underneath), what stands in the way, and what they learn.', why: 'A character whose wants you know will act on their own when you draft.', mistake: 'Giving only the hero a goal. Every major character wants something, including the people in the way.', example: 'Cyrus: wants the boat forgotten (goal), because the truth would cost him the harbor (ambition); Marisol stands in the way; he learns the harbor was never his to keep.' },
  { n: 4, name: 'One Page', lands: 'The One-Page Synopsis, in the Story World', teach: 'Grow each sentence of the paragraph into a paragraph of its own.', why: 'This is the first time the whole story sits on one page, so you can see what is missing between the disasters.', mistake: 'Polishing. This page is for you; it can be plain.', example: 'The sentence about the first disaster grows: what Marisol sees on the rocks, who the dead man was, and what she decides to do about it.' },
  { n: 5, name: 'Their Own Stories', lands: "Each character's record: The Story as They Tell It", teach: 'For each major character, a page of the story as they lived it, in their own voice.', why: 'Seeing the book from the other side shows you motives, gaps and the villain\'s logic.', mistake: 'Writing every character in your own voice. Let each one sound like themselves.', example: 'Cyrus tells it: "The boat came in on a Tuesday, and I knew before anyone that it would ruin us."' },
  { n: 6, name: 'The Longer Synopsis', lands: 'The Longer Synopsis, in the Story World', teach: 'Grow the one-page synopsis into about four pages: the whole story, plainly told.', why: 'The longer telling finds the scenes hiding inside the paragraphs.', mistake: 'Stopping to write prose. This is the plan, not the book.', example: 'The one paragraph about the harbor master\'s lie becomes a page: where it happens, who hears it, and what it costs.' },
  { n: 7, name: 'Full Character Charts', lands: "Each character's full record in the Story Brain", teach: 'Fill in everything else you know about each character: how they look and sound, their history, what they fear.', why: 'You will need these details when you draft, and finding them now keeps you on the page later.', mistake: 'Filling every field. Fill what matters to this book.', example: 'Marisol eats her supper standing up at the lamp. That one habit will show up in three scenes.' },
  { n: 8, name: 'The Scene List', lands: 'Scene Ideas, Becoming a Scene', teach: 'List every scene you can see from the longer synopsis, one line each.', why: 'A list lets you see the book\'s order and pace before you write it.', mistake: 'Waiting for a perfect list. Add scenes as you find them; reorder later.', example: 'The empty boat. The lamp room at midnight. Cyrus at the harbor office.' },
  { n: 9, name: 'Each Scene, Described', lands: "Each scene card: What This Scene Must Do", teach: 'For each scene card, a short paragraph: what the scene must do for the book. This step is optional.', why: 'When you sit down to draft a scene, its job is already waiting for you.', mistake: 'Describing every line of dialogue. Name the job and let the drafting find the words.', example: 'The empty boat: put the mystery in Marisol\'s hands, so she can\'t ignore it.' },
  { n: 10, name: 'The First Draft', lands: 'The Writing Room', teach: 'Write the book, scene by scene, with everything you grew beside you.', why: 'You have done the thinking, so the drafting can be about the writing.', mistake: 'Treating the plan as a cage. When the page goes somewhere better, the page wins.', example: 'Open The Writing Room and start with the empty boat.' },
];

function Box({ label, v, onSave, rows = 4 }: { label: string; v: V | undefined; onSave: (t: string) => Promise<void>; rows?: number }) {
  const [t, setT] = useState(v?.text ?? '');
  const [saved, setSaved] = useState(false);
  const was = useRef(v?.text ?? '');
  useEffect(() => { setT(v?.text ?? ''); was.current = v?.text ?? ''; }, [v?.text]);
  return (
    <label className="field grow-box"><span>{label}{v?.decided ? <em className="grow-decided"> Decided</em> : v?.text ? <em className="grow-pencil"> In pencil</em> : null}</span>
      <textarea value={t} rows={rows} onChange={(e) => { setT(e.target.value); setSaved(false); }}
        onBlur={async () => { if (t.trim() && t !== was.current) { await onSave(t); was.current = t; setSaved(true); } }} />
      {saved && <small className="saved-note">Saved, in pencil until you decide.</small>}
    </label>
  );
}

export function GrowView({ ctx }: { ctx: Ctx }) {
  const [st, setSt] = useState<State | null>(null);
  const [step, setStep] = useState(() => { try { return Number(localStorage.getItem(`grow-step-${ctx.projectId}`)) || 1; } catch { return 1; } });
  const [who, setWho] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [list, setList] = useState('');
  const [error, setError] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/grow`).then(setSt).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem(`grow-step-${ctx.projectId}`, String(step)); } catch { /* ignore */ } }, [step, ctx.projectId]);
  const save = (target: Record<string, string>) => async (text: string) => { try { setSt(await api.post(`/api/projects/${ctx.projectId}/grow`, { ...target, text })); } catch (e) { setError((e as Error).message); } };
  async function addCharacter(e: React.FormEvent) {
    e.preventDefault(); if (!newName.trim()) return;
    const c = await api.post(`/api/projects/${ctx.projectId}/elements`, { kind: 'character', title: newName.trim() });
    setNewName(''); setWho(c.id); await load();
  }
  async function addScenes() {
    for (const line of list.split('\n').map((x) => x.trim()).filter(Boolean)) await api.post(`/api/projects/${ctx.projectId}/scene-ideas`, { text: line, purpose: 'becoming' });
    setList(''); await load();
  }
  if (!st) return <div className="content muted">{error || 'Opening your steps…'}</div>;
  const S = STEPS[step - 1]!;
  const char = st.characters.find((c) => c.id === who) ?? st.characters[0];
  const pick = (
    <div className="grow-who">
      {st.characters.length > 0 && (
        <label className="field"><span>Character</span>
          <select value={char?.id ?? ''} onChange={(e) => setWho(e.target.value)}>{st.characters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>)}
      <form className="row" onSubmit={addCharacter}><input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Another character's name" aria-label="New Character" style={{ maxWidth: 280 }} /><button className="btn" type="submit">Add Character</button></form>
    </div>
  );
  return (
    <div className="scroll"><div className="grow-view">
      <nav className="grow-steps" aria-label="The Steps">
        <h1>Grow Your Story</h1>
        <p className="lead">Step by step, from one sentence to a whole book.</p>
        <ol>{STEPS.map((x) => <li key={x.n}><button aria-current={step === x.n ? 'step' : undefined} onClick={() => setStep(x.n)}><span className="n">{x.n}</span>{x.name}</button></li>)}</ol>
        <p className="small muted grow-credit">After Randy Ingermanson's Snowflake Method, taught here in our own words. This program is not affiliated with him.</p>
      </nav>
      <section className="grow-step" aria-labelledby="grow-h">
        <h2 id="grow-h">Step {S.n}: {S.name}</h2>
        <p className="grow-lands">Lands in: {S.lands}</p>
        <div className="grow-teach">
          <p>{S.teach}</p>
          <p><strong>Why it helps.</strong> {S.why}</p>
          <p><strong>The common mistake.</strong> {S.mistake}</p>
          <p><strong>Example.</strong> <em>{S.example}</em></p>
        </div>
        {error && <div className="notice error small" role="alert">{error}</div>}
        {step === 1 && <Box label="The One Sentence" v={st.world.logline} rows={2} onSave={save({ world: 'logline' })} />}
        {step === 2 && <><Box label="The One Sentence, to Grow From" v={st.world.logline} rows={2} onSave={save({ world: 'logline' })} /><Box label="The One Paragraph" v={st.world.paragraph} rows={7} onSave={save({ world: 'paragraph' })} /></>}
        {step === 3 && <>{pick}{char && <div key={char.id}>
          <Box label="Their Storyline in One Sentence" v={char.storyline} rows={2} onSave={save({ elementId: char.id, field: 'storyline' })} />
          <Box label="Goal" v={char.goal} rows={2} onSave={save({ elementId: char.id, field: 'goal' })} />
          <Box label="Ambition (Why They Want It)" v={char.ambition} rows={2} onSave={save({ elementId: char.id, field: 'ambition' })} />
          <Box label="Conflict (What Stands in the Way)" v={char.conflict} rows={2} onSave={save({ elementId: char.id, field: 'conflict' })} />
          <Box label="Epiphany (What They Learn)" v={char.epiphany} rows={2} onSave={save({ elementId: char.id, field: 'epiphany' })} /></div>}</>}
        {step === 4 && <><Box label="The One Paragraph, to Grow From" v={st.world.paragraph} rows={5} onSave={save({ world: 'paragraph' })} /><Box label="The One-Page Synopsis" v={st.world.synopsis_page} rows={16} onSave={save({ world: 'synopsis_page' })} /></>}
        {step === 5 && <>{pick}{char && <Box key={char.id} label={`The Story as ${char.title} Tells It`} v={char.their_story} rows={16} onSave={save({ elementId: char.id, field: 'their_story' })} />}</>}
        {step === 6 && <><Box label="The One-Page Synopsis, to Grow From" v={st.world.synopsis_page} rows={8} onSave={save({ world: 'synopsis_page' })} /><Box label="The Longer Synopsis" v={st.world.synopsis_long} rows={24} onSave={save({ world: 'synopsis_long' })} /></>}
        {step === 7 && <ul className="grow-chars">{st.characters.length ? st.characters.map((c) => <li key={c.id}><button className="btn link" onClick={() => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id: c.id })); } catch { /* ignore */ } ctx.go('brain'); }}>Open {c.title}'s Record</button></li>) : <li className="muted">Add your characters in step 3 first.</li>}</ul>}
        {step === 8 && <>
          <label className="field"><span>Scenes, One per Line</span><textarea value={list} rows={10} onChange={(e) => setList(e.target.value)} placeholder={'The empty boat\nThe lamp room at midnight\nCyrus at the harbor office'} /></label>
          <div className="row"><button className="btn write" disabled={!list.trim()} onClick={() => void addScenes()}>Add These as Scene Ideas</button>
            <span className="small muted">You have {st.ideas} scene idea{st.ideas === 1 ? '' : 's'}. Each one comes in as Becoming a Scene.</span></div>
        </>}
        {step === 9 && (st.cards.length ? st.cards.map((c) => <Box key={c.id} label={c.title} v={c.purpose} rows={3} onSave={save({ elementId: c.id, field: 'purpose' })} />)
          : <p className="muted">No scene cards yet. In the Story Brain's Scene Ideas, choose an idea that is Becoming a Scene and click Make a Scene Card.</p>)}
        {step === 10 && <button className="btn write" onClick={() => ctx.go('write')}>Open The Writing Room</button>}
        <div className="row grow-nav">
          {step > 1 && <button className="btn" onClick={() => setStep(step - 1)}>Back to Step {step - 1}</button>}
          {step < 10 && <button className="btn" onClick={() => setStep(step + 1)}>On to Step {step + 1}</button>}
        </div>
      </section>
    </div></div>
  );
}
