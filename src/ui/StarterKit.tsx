import { useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { KITS, kitOf, type Kit } from '../core/kits';

// Start From a Kit? What books like hers usually need, set up in one choice, at the top of Novel Setup.
// Every part is an ordinary setup choice she can change afterward.

const n = (x: number) => x.toLocaleString('en-US');
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function StarterKit({ ctx, setup, frameworks, catalog, save }: { ctx: Ctx; setup: any; frameworks: string[]; catalog: any; save: (patch: Record<string, unknown>, note?: string) => Promise<void> }) {
  const chosen: string | null = ctx.settings?.kit ?? null;
  const [open, setOpen] = useState(chosen == null);
  const [pick, setPick] = useState<Kit>(KITS[0]!);
  const [target, setTarget] = useState(() => n(Math.round((KITS[0]!.length.low + KITS[0]!.length.high) / 2 / 5000) * 5000));
  const [err, setErr] = useState('');
  const choose = (k: Kit) => { setPick(k); setTarget(n(Math.round((k.length.low + k.length.high) / 2 / 5000) * 5000)); };
  const fw = catalog.frameworks.find((f: any) => f.key === pick.framework);
  const st = pick.storyType ? catalog.storyTypes.find((t: any) => t.key === pick.storyType) : null;
  const genre = catalog.genres.find((g: any) => g.key === pick.genre.key);
  const has = (k: Kit) => setup.genres.some((g: any) => g.key === k.genre.key);

  async function use() {
    setErr('');
    const words = Number(target.replace(/[^\d]/g, ''));
    if (target.trim() && (!Number.isFinite(words) || words < 1000)) { setErr('Your target should be a number of words, such as 80,000.'); return; }
    // A second kit mixes in: its genre comes in as secondary, and nothing already chosen is taken away.
    const first = !setup.genres.some((g: any) => g.role === 'primary');
    const genres = has(pick) ? setup.genres : [...setup.genres, { ...pick.genre, role: first ? 'primary' : 'secondary' }];
    const storyTypes = pick.storyType && !setup.storyTypes.some((t: any) => t.key === pick.storyType) ? [...setup.storyTypes, { key: pick.storyType, role: setup.storyTypes.length ? 'secondary' : 'primary' }] : setup.storyTypes;
    await save({ genres, storyTypes, frameworks: [...new Set([...frameworks, pick.framework])] }, `The ${pick.name} Kit is set up. Every part of it is an ordinary choice on these pages, yours to change.`);
    try {
      await api.patch(`/api/projects/${ctx.projectId}/settings`, { kit: chosen && chosen !== 'none' ? chosen : pick.key, ...(target.trim() ? { targetWords: words } : {}) });
      await ctx.refreshProject();
      setOpen(false);
    } catch (e) { setErr((e as Error).message); }
  }
  async function nothing() {
    try { await api.patch(`/api/projects/${ctx.projectId}/settings`, { kit: 'none' }); await ctx.refreshProject(); setOpen(false); } catch (e) { setErr((e as Error).message); }
  }

  if (!open) {
    const k = kitOf(chosen);
    return (
      <p className="small kit-line">
        <span className="muted">{k ? `Started from the ${k.name} Kit.` : 'Started with nothing set up.'}</span>{' '}
        <button className="btn link small" onClick={() => setOpen(true)}>{k ? 'Mix In Another Kit' : 'Start From a Kit'}</button>
      </p>
    );
  }
  return (
    <section className="section kit" aria-label="Start From a Kit?">
      <h2>Start From a Kit?</h2>
      <p className="muted">A kit sets up what books like yours usually need. Change any of it, any time.</p>
      <div className="kit-choices" role="radiogroup" aria-label="Kits">
        {KITS.map((k) => (
          <button key={k.key} role="radio" aria-checked={pick.key === k.key} className="kit-choice" onClick={() => choose(k)}>
            <span className="kit-name">{k.name}</span>
            <span className="kit-sub">{k.line}{has(k) ? '. Already set up' : ''}</span>
          </button>
        ))}
      </div>
      <div className="kit-detail">
        <div className="kit-on">
          <h3>The {pick.name} Kit Turns On</h3>
          <ul>
            <li><strong>Genre:</strong> {pick.genre.name}{genre?.leansOn?.length ? `, which leans on ${andList(genre.leansOn)}` : ''}. Its questions show on the Genres page.</li>
            {st && <li><strong>Story type:</strong> {st.name}, with what it needs: {st.needs.join(', ')}.</li>}
            {fw && <li><strong>A plan to start from:</strong> {fw.name}. Or choose another on My Storytelling Toolkit, or none.</li>}
            <li><strong>Your target length</strong>, set from the box beside this.</li>
          </ul>
        </div>
        <div className="kit-length">
          <h3>Typical Length</h3>
          <p>{pick.name === "Women's Fiction" ? "Women's fiction" : `A ${pick.name.toLowerCase()} novel`} usually runs <strong>{n(pick.length.low)} to {n(pick.length.high)}</strong> words. {pick.length.note}</p>
          <label className="field"><span>Your Target</span><input type="text" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Your Target, in Words" /></label>
          <p className="small muted">Ranges agents commonly ask for, from Writer's Digest's guide to word counts.</p>
        </div>
      </div>
      {err && <div className="notice error" role="alert">{err}</div>}
      <div className="row kit-actions">
        <button className="btn write" onClick={() => void use()}>Use the {pick.name} Kit</button>
        {chosen == null && <button className="btn link" onClick={() => void nothing()}>Start With Nothing Set Up</button>}
        {chosen != null && <button className="btn link" onClick={() => setOpen(false)}>Not Now</button>}
        <span className="small muted">A book can mix kits: a mystery with a romance inside it takes both.</span>
      </div>
    </section>
  );
}
