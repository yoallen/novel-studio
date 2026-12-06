import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api';
import type { Ctx } from './App';
import { valueText } from './status';

// The Value Square (after Robert McKee) for one storyline, and the Braid: storylines drawn as threads through the
// book. Both only read; every change is made on the records and cards they point to.

interface SqScene { planId: string; sceneId: string | null; title: string; beat: string | null; start: string | null; end: string | null; depthStart: string | null; depthEnd: string | null }
interface Square { storyline: { id: string; title: string; letter: string | null }; value: string | null; corners: { depth: string; word: string | null; scenes: SqScene[] }[]; notPlaced: SqScene[]; scenes: number }

const CORNER_COLOR: Record<string, string> = { 'The Positive': 'var(--jewel-sapphire)', 'The Negation of the Negation': 'var(--yours-text)' };
// Laid out the way the square is drawn: the value and its contrary across the top, the negation of the negation
// under the value, the contradictory across from it.
const ORDER = ['The Positive', 'The Contrary', 'The Negation of the Negation', 'The Contradictory'];

export function ValueSquare({ ctx, storylineId, onClose, onOpenCard }: { ctx: Ctx; storylineId: string; onClose: () => void; onOpenCard: (planId: string) => void }) {
  const [sq, setSq] = useState<Square | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/storylines/${storylineId}/square`).then(setSq).catch((e) => setErr(e.message)); }, [ctx.projectId, storylineId]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const open = (id: string) => { onClose(); onOpenCard(id); };
  const name = sq ? `${sq.storyline.letter ? `${sq.storyline.letter}: ` : ''}${sq.storyline.title}` : '';
  const value = sq?.value ? valueText(sq.value) : '';
  const scene = (s: SqScene) => (
    <li key={s.planId}>
      <button className="btn link" onClick={() => open(s.planId)}>{s.title}</button>{s.beat && <span className="muted"> ({s.beat})</span>}
      {(s.start || s.end) && <span className="vs-turn">{valueText(s.start) || 'No Opening Value'} to {valueText(s.end) || 'no Ending Value'}</span>}
    </li>
  );
  const bottom = sq?.corners.find((c) => c.depth === 'The Negation of the Negation');
  return createPortal(
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="The Value Square">
      <div className="sheet-overlay-close"><button className="btn" onClick={onClose}>Close the Value Square</button></div>
      {err && <p className="notice error">{err}</p>}
      {!sq ? !err && <p className="muted">Drawing the square…</p> : (
        <div className="vs">
          <header>
            <p className="vs-kicker">Storyline: {name}</p>
            <h1>The Value Square</h1>
            <p className="vs-sub">The value at stake in this storyline, and how far the story drives it from its best toward its darkest form.</p>
            <p className="vs-lead"><strong>A value</strong> is what a story is really about beneath its events: something people cannot live well without, such as trust, love, justice, freedom or truth. It can swing from positive to negative and back. The whole storyline has one, and every scene has one too: the <strong>Opening Value</strong> and <strong>Ending Value</strong> on its scene card.{value ? <> In this storyline the value is <strong>{value}</strong>.</> : null}</p>
            {!value && <p className="notice">This storyline has no value yet. Add one on its record, under <strong>Values It Carries</strong>, and name the four corners under <strong>The Value Square</strong>.</p>}
          </header>
          <div className="vs-square">
            {ORDER.map((d) => {
              const c = sq.corners.find((x) => x.depth === d)!;
              return (
                <section key={d} className="vs-corner" aria-label={d} style={CORNER_COLOR[d] ? { boxShadow: `inset 0 3px 0 ${CORNER_COLOR[d]}, var(--lift)` } : undefined}>
                  <p className="vs-name" style={CORNER_COLOR[d] ? { color: CORNER_COLOR[d] } : undefined}>{d}</p>
                  <p className={`vs-word${c.word ? '' : ' unset'}`}>{c.word ? valueText(c.word) : 'Not named yet'}</p>
                  <p className="vs-label">Scenes Standing Here</p>
                  {c.scenes.length ? <ul className="vs-scenes">{c.scenes.map(scene)}</ul> : <p className="vs-none">No scene stands here yet.</p>}
                </section>
              );
            })}
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="vs-lines">
              <line x1="47" y1="20" x2="53" y2="20" vectorEffect="non-scaling-stroke" />
              <line x1="25" y1="43" x2="25" y2="57" vectorEffect="non-scaling-stroke" />
              <line x1="44" y1="44" x2="56" y2="56" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          {sq.scenes > 0 && bottom && !bottom.scenes.length && (
            <p className="coach-pen vs-pen">No scene reaches the last corner yet. What would be worse in kind, not only in size?</p>
          )}
          {sq.notPlaced.length > 0 && (
            <section className="vs-unplaced" aria-label="Not Placed Yet">
              <h2>Not Placed Yet</h2>
              <p>These scenes move this storyline, but no depth is chosen under their Ending Value, so the square does not guess where they stand. Open a card and choose <strong>How Deep</strong> under its Ending Value to place it.</p>
              <ul className="vs-scenes">{sq.notPlaced.map(scene)}</ul>
            </section>
          )}
          {sq.scenes === 0 && <p className="muted">No scene cards move this storyline yet. Connect a card to it with "moves forward", choose how deep its Ending Value stands, and it takes its place here.</p>}
          <section className="vs-teach" aria-label="The Four Corners">
            <h2>The Four Corners</h2>
            <div className="vs-teach-grid">
              <div><h3>The Positive: the value whole</h3><p>The value alive and working: what the character stands to keep, win back or lose. Marisol trusts the light, and she trusts Cyrus Hale, who taught her to read the tide tables when she was a girl.</p></div>
              <div><h3>The Contrary: the first step away</h3><p>A negative that is not yet the opposite. Nothing is broken outright, so it is easy to explain away, which is why so many stories begin here. When Cyrus tows the empty boat off before she can look inside, Marisol tells herself he is only doing his job. That is doubt: trust with a crack in it.</p></div>
              <div><h3>The Contradictory: the value reversed</h3><p>The plain opposite, out in the open, where someone can be blamed for it. In the logbook Marisol learns that the night Eli drowned, Cyrus heard the mayday and did not launch the boat. That is betrayal, and she knows exactly who did it.</p></div>
              <div><h3>The Negation of the Negation: the opposite turned on itself</h3><p>Not more of the opposite but a worse kind of it: a negative folded back on itself until it no longer looks like a negative at all. A betrayed woman still knows who wronged her and still trusts the people who did not. Marisol, here, would trust no one, not even herself, and call it keeping watch, the very thing a keeper is proud of. The wrong now wears the value's own face. This corner usually takes one of three shapes: the negative turned inward, as in lying to yourself or hating yourself; the negative done in the value's name, as in cruelty called love or control called protection; or the negative a person has come to want.</p></div>
            </div>
            <div className="vs-teach-grid vs-teach-more">
              <div><h3>The Storyline's Value and Each Scene's Value</h3><p>Every scene card has its own Opening Value and Ending Value, riding on What's at Stake in This Scene. Most scenes turn a piece of the storyline's value up close, such as Trust in Cyrus in a story about trust; some turn a different value that feeds it, such as Safety in "The empty boat." The square places each scene at the corner its Ending Value reaches, so you can watch the storyline climb down, scene by scene.</p></div>
              <div><h3>A Turn Can Go Deeper, Not Only Across</h3><p>A + or - on a card says which side of the value a scene ends on. It cannot say how far down. "The logbook" starts in doubt and ends in betrayal: minus to minus, and the biggest turn in the book so far. When a card's two values carry the same sign, choose How Deep under each one before you call the scene flat.</p></div>
              <div><h3>Why the Last Corner Matters</h3><p>A story that stops at the Contradictory has shown the opposite of its value, but not the bottom of it. Going all the way to the fourth corner shows the most a character can lose, and whatever comes after, a climb back or a fall, carries the weight of how far down the story went. Stories rarely move corner by corner in order; scenes swing back and forth. What matters is whether, somewhere, the story goes all the way down.</p></div>
              <div><h3>The Common Mistake</h3><p>Writing the fourth corner as a bigger third corner: a worse betrayal, or more people betraying her. Bigger is still the Contradictory. Ask what would be worse in kind, not in size: where does distrust stop being something done to her and become something she is? It does not have to be loud. In a quiet book, the fourth corner can be one woman bolting her own door against the only friend she has.</p></div>
            </div>
            <p className="small muted">The square comes from Robert McKee, <em>Story</em> (1997), and is taught here in this program's own words. Not affiliated with or endorsed by Robert McKee.</p>
          </section>
        </div>
      )}
    </div>,
    document.body,
  );
}

// ---------- the Braid ----------
interface Strand { id: string; title: string; letter: string | null }
interface GridRow { index: number; title: string; planId: string | null; sceneId: string | null; chapter: number | null; strands: string[] }
const THREAD = ['var(--jewel-emerald)', 'var(--jewel-ruby)', 'var(--jewel-sapphire)', 'var(--jewel-amethyst)', 'var(--pencil)'];
const LANE = 90, LEFT = 230, RIGHT = 1080, TOP = 50;

/** Where each storyline goes quiet: a stretch with no scene that moves it, long for this book. */
export function braidShape(strands: Strand[], grid: GridRow[]) {
  const n = grid.length;
  const quietGap = Math.max(3, Math.ceil(n / 8));
  const lane = new Map(strands.map((s, i) => [s.id, TOP + i * LANE]));
  const x = (i: number) => (n <= 1 ? (LEFT + RIGHT) / 2 : LEFT + ((i - 1) / (n - 1)) * (RIGHT - LEFT));
  const knots = grid.filter((g) => g.strands.length > 1).map((g) => ({ ...g, x: x(g.index), y: g.strands.reduce((a, s) => a + lane.get(s)!, 0) / g.strands.length }));
  const threads = strands.map((s, k) => {
    const at = grid.filter((g) => g.strands.includes(s.id));
    const pts = at.map((g) => ({ index: g.index, chapter: g.chapter, x: x(g.index), y: g.strands.length > 1 ? knots.find((kn) => kn.index === g.index)!.y : lane.get(s.id)! }));
    const segs = pts.slice(1).map((p, i) => ({ from: pts[i]!, to: p, quiet: p.index - pts[i]!.index > quietGap }));
    // A thread that begins or ends in a knot is drawn in from its own lane and back out, so it never vanishes into the gold.
    const ly = lane.get(s.id)!;
    if (pts.length && pts[0]!.y !== ly) segs.unshift({ from: { ...pts[0]!, x: pts[0]!.x - 80, y: ly }, to: pts[0]!, quiet: false });
    if (pts.length && pts[pts.length - 1]!.y !== ly) segs.push({ from: pts[pts.length - 1]!, to: { ...pts[pts.length - 1]!, x: pts[pts.length - 1]!.x + 80, y: ly }, quiet: false });
    const others = at.some((g) => g.strands.length > 1);
    return { strand: s, color: THREAD[k % THREAD.length]!, lane: lane.get(s.id)!, pts, segs, others };
  });
  return { threads, knots, height: TOP * 2 + (strands.length - 1) * LANE + 30, x };
}

const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => { const dx = (b.x - a.x) / 2; return `M${a.x} ${a.y} C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`; };
const label = (s: Strand) => `${s.letter ? `${s.letter}: ` : ''}${s.title}`;
const where = (p: { index: number; chapter: number | null }) => (p.chapter ? `chapter ${p.chapter}` : `scene ${p.index}`);

export function Braid({ strands, grid, onOpenCard, onSquare }: { strands: Strand[]; grid: GridRow[]; onOpenCard: (planId: string) => void; onSquare: (id: string) => void }) {
  if (!grid.length) return <p className="muted">No scenes or scene cards yet. Once cards move your storylines forward, the braid draws them.</p>;
  const { threads, knots, height, x } = braidShape(strands, grid);
  const short = (t: string) => (t.length > 24 ? `${t.slice(0, 23)}…` : t);
  // Chapter numbers along the foot, where a new chapter begins, never crowded.
  const ticks: { x: number; text: string }[] = [];
  let lastCh: number | null = null;
  for (const g of grid) {
    const ch = g.chapter;
    if (ch != null && ch !== lastCh) { const px = x(g.index); if (!ticks.length || px - ticks[ticks.length - 1]!.x > 34) ticks.push({ x: px, text: String(ch) }); lastCh = ch; }
  }
  const quiet = threads.flatMap((t) => t.segs.filter((s) => s.quiet).map((s) => ({ t, s })));
  const alone = threads.filter((t) => t.pts.length > 1 && !t.others && strands.length > 1 && (t.strand.letter ?? '').toUpperCase() !== 'A');
  const summary = `${strands.length} storyline${strands.length === 1 ? '' : 's'} through ${grid.length} scene${grid.length === 1 ? '' : 's'}. ${knots.length ? `${knots.length} scene${knots.length === 1 ? ' moves' : 's move'} more than one: ${knots.map((k) => k.title).join(', ')}.` : 'No scene moves more than one.'}`;
  return (
    <div className="braid">
      <div className="braid-sheet">
        <svg role="img" aria-label={summary} viewBox={`0 0 1100 ${height}`} className="braid-svg">
          {threads.map((t) => <text key={t.strand.id} x={0} y={t.lane + 6} className="braid-name" style={{ fill: t.color }}>{short(label(t.strand))}</text>)}
          <g fill="none" strokeLinecap="round">
            {threads.map((t) => t.segs.length === 0
              ? <circle key={t.strand.id} cx={t.pts[0]!.x} cy={t.pts[0]!.y} r={5} style={{ fill: t.color }} />
              : t.segs.map((s, i) => <path key={`${t.strand.id}-${i}`} d={curve(s.from, s.to)} style={{ stroke: t.color }} strokeWidth={s.quiet ? 5 : 7} strokeDasharray={s.quiet ? '2 14' : undefined} />))}
          </g>
          {knots.map((k) => (
            <g key={k.index} className="braid-knot" role="button" tabIndex={0} aria-label={`Open ${k.title}`}
              onClick={() => k.planId && onOpenCard(k.planId)} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && k.planId) { e.preventDefault(); onOpenCard(k.planId); } }}>
              <title>{k.title}</title>
              <circle cx={k.x} cy={k.y} r={9} />
            </g>
          ))}
          {ticks.map((t) => <text key={t.x} x={t.x} y={height - 6} className="braid-tick" textAnchor="middle">{t.text}</text>)}
        </svg>
        <p className="braid-key">Scenes and scene cards, in story order{ticks.length ? '; the numbers along the foot are chapters, where scenes are written' : ''}. A gold knot is a scene that moves two storylines at once; click one to open that scene's card. Where a thread thins to dots, no scene moves it for a long stretch.</p>
      </div>
      <div className="braid-notes">
        <section aria-label="What the Braid Shows">
          <h3>What the Braid Shows</h3>
          {knots.length ? <p>{knots.length === 1 ? 'One scene moves' : `${knots.length} scenes move`} more than one storyline: {knots.map((k, i) => <span key={k.index}>{i ? ', ' : ''}<button className="btn link" onClick={() => k.planId && onOpenCard(k.planId)}>{k.title}</button></span>)}.</p> : <p>No scene moves more than one storyline yet. The strongest scenes move more than one.</p>}
          {quiet.length > 0 && <p>{quiet.map(({ t, s }, i) => <span key={i}>{i ? ' ' : ''}<strong>{t.strand.title}</strong> goes quiet from {where(s.from)} to {where(s.to)}.</span>)}</p>}
          <p className="small muted">The same marks as the grid, drawn as threads.</p>
        </section>
        <section aria-label="Each Storyline's Value Square">
          <h3>Each Storyline's Value Square</h3>
          <ul className="braid-squares">{strands.map((s) => <li key={s.id}><button className="btn link" onClick={() => onSquare(s.id)}>{label(s)}</button></li>)}</ul>
        </section>
        {alone[0] && <p className="coach-pen braid-pen">{alone[0].strand.title} never meets another storyline. What if one scene moved it and the main story together?</p>}
      </div>
    </div>
  );
}
