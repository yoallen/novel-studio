import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { NF_KITS, nfKitOf, type NfKit } from '../core/kits';
import { TeachFold } from './Press';

// Book Setup, for a nonfiction book: a kit for the kind of book it is, and the four answers every nonfiction
// author settles before the first chapter. They take the place of the novel's starter kit, genres and story types.

const n = (x: number) => x.toLocaleString('en-US');

const TEACH = {
  reader: { label: 'Who It Is For', what: 'The one reader who needs this book most, described as a person: who they are and where they are when they pick it up.', why: 'Every choice in a nonfiction book, from what goes in to how long a chapter runs, gets easier when you can see the reader. Agents and editors ask this first.', mistake: '"Anyone who wants to grow." A book for everyone has no reader an editor can picture.', example: 'Someone who grew up near the water and left, and still wonders what the people who stayed were keeping.' },
  takeaway: { label: 'What They Take Away', what: 'What the reader knows, can do or believes on the last page that they did not on the first.', why: 'Nonfiction is read for what it gives. This is the promise the whole book keeps, and what each chapter\'s promise adds up to.', mistake: 'A topic ("lighthouses") instead of a change in the reader.', example: 'That keeping watch over other people can be a way of hiding from them, and how to tell the difference.' },
  why: { label: 'Why You', what: 'What you lived, studied or did that gives you the right to write this book.', why: 'Readers trust a guide who has been there. Publishers ask it in the proposal as About the Author.', mistake: 'Apologizing for what you lack instead of naming what you have.', example: 'Twelve years as keeper of Gull Point Light, the last keeper on the island.' },
  leaveOut: { label: 'What It Leaves Out', what: 'What this book is not about, said plainly, so you can say no to it while you write.', why: 'Most nonfiction drafts run long because everything the author knows wants in. Deciding what stays out keeps the book its true size.', mistake: 'Leaving it blank, then trying to fit in every story and every source.', example: 'The history of every light on the coast. This is one keeper and one year.' },
};

/** The kind of nonfiction book, from a kit: its usual length and what it turns on. */
export function NfKitSection({ ctx, plan, onPlan, onChosen }: { ctx: Ctx; plan: any; onPlan: (p: any) => void; onChosen: () => void }) {
  const [pick, setPick] = useState<NfKit>(nfKitOf(plan.kit) ?? NF_KITS[0]!);
  const [open, setOpen] = useState(!plan.kit);
  const [error, setError] = useState('');
  const chosen = nfKitOf(plan.kit);
  async function useKit() {
    setError('');
    try {
      const target = Math.round((pick.length.low + pick.length.high) / 2 / 1000) * 1000;
      if (!ctx.settings?.targetWords) await api.patch(`/api/projects/${ctx.projectId}/settings`, { targetWords: target });
      onPlan(await api.put(`/api/projects/${ctx.projectId}/press/bookPlan`, { value: { ...plan, kit: pick.key } }));
      setOpen(false); onChosen(); await ctx.refreshProject();
    } catch (e) { setError((e as Error).message); }
  }
  async function none() { setOpen(false); if (!plan.kit) onPlan(await api.put(`/api/projects/${ctx.projectId}/press/bookPlan`, { value: { ...plan, kit: 'none' } })); onChosen(); }
  if (!open) return (
    <p className="small kit-line"><span className="muted">{chosen ? `Started from the ${chosen.name} Kit.` : 'Started with nothing set up.'}</span>{' '}
      <button className="btn link small" onClick={() => setOpen(true)}>{chosen ? 'Choose Another Kit' : 'Start From a Kit'}</button></p>
  );
  return (
    <section className="section kit" aria-label="Start From a Kit?">
      <h2>Start From a Kit?</h2>
      <p className="muted">A kit says what books like yours usually are: how long they run and which tools they lean on. Every tool stays available whatever you choose. Change it any time.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <div className="kit-choices" role="radiogroup" aria-label="Kits">
        {NF_KITS.map((k) => (
          <button key={k.key} role="radio" aria-checked={pick.key === k.key} className="kit-choice" onClick={() => setPick(k)}>
            <span className="kit-name">{k.name}</span><span className="kit-sub">{k.line}</span>
          </button>
        ))}
      </div>
      <div className="kit-detail">
        <section className="kit-on" aria-label={`The ${pick.name} Kit Turns On`}>
          <h3>The {pick.name} Kit Turns On</h3>
          <ul>{pick.turnsOn.map((t) => <li key={t}>{t}.</li>)}</ul>
        </section>
        <section className="kit-length" aria-label="Typical Length">
          <h3>Typical Length</h3>
          <p>Books like this usually run <strong>{n(pick.length.low)} to {n(pick.length.high)}</strong> words. {pick.length.note}</p>
          <p className="small muted">Common ranges, not rules. {ctx.settings?.targetWords ? 'Your target length stays as you set it.' : 'The middle of the range becomes your target length, yours to change in Settings.'}</p>
        </section>
      </div>
      <div className="row">
        <button className="btn write" onClick={() => void useKit()}>Use the {pick.name} Kit</button>
        <button className="btn link" onClick={() => void none()}>Start With Nothing Set Up</button>
      </div>
    </section>
  );
}

/** Who the book is for, what they take away, why you, and what it leaves out. */
export function BookPlanSection({ plan, onSave }: { plan: any; onSave: (patch: any) => void }) {
  const Txt = ({ k }: { k: keyof typeof TEACH }) => {
    const t = TEACH[k];
    return (
      <div className="field press-field">
        <label><span>{t.label}</span>
          <textarea rows={2} defaultValue={plan[k]} key={`${k}-${plan[k]}`} onBlur={(e) => { if (e.target.value !== plan[k]) onSave({ [k]: e.target.value }); }} /></label>
        <TeachFold t={t} />
      </div>
    );
  };
  return (
    <section className="section" aria-label="The Reader and the Promise">
      <p className="small muted">Four answers every nonfiction author settles before the first chapter. They show on Where Was I?, and they are where your book proposal starts.</p>
      <Txt k="reader" />
      <Txt k="takeaway" />
      <Txt k="why" />
      <Txt k="leaveOut" />
    </section>
  );
}

/** The book plan, loaded and saved: for Book Setup. */
export function useBookPlan(ctx: Ctx) {
  const [plan, setPlan] = useState<any>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/press/bookPlan`).then(setPlan).catch(() => setPlan(null)); }, [ctx.projectId]);
  const save = async (patch: any) => setPlan(await api.put(`/api/projects/${ctx.projectId}/press/bookPlan`, { value: { ...plan, ...patch } }));
  return { plan, setPlan, save };
}
