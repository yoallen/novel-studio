import { V } from './vocab';
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// The Living Mosaic: a mind filling with her story. Every decision set in ink takes its place in the head,
// from the crown outward, in the order she made it; decisions still in pencil rest loose at the growing edge;
// the rest of the head is room to grow. Pointing at a piece names it, and clicking opens it.

type PieceKind = 'character' | 'scene' | 'place' | 'idea' | 'chapter';
interface Piece { id: string; kind: PieceKind; title: string; elementId: string | null; sceneId: string | null; at: string; ink: boolean }
interface Mosaic { pieces: Piece[]; ink: number; pencil: number; words: number; grewToday: { count: number; sentence: string } | null }

const JEWEL: Record<PieceKind, string> = { character: 'var(--jewel-ruby)', scene: 'var(--jewel-sapphire)', place: 'var(--jewel-emerald)', idea: 'var(--jewel-amethyst)', chapter: 'var(--jewel-gold)' };
const KIND_NAME: Record<PieceKind, string> = { character: 'Character', scene: 'Scene', place: 'Place', idea: 'Idea', chapter: 'Finished Chapter' };
const LEGEND: [PieceKind, string][] = [['character', 'Characters'], ['scene', 'Scenes'], ['place', 'Places'], ['idea', 'Ideas'], ['chapter', 'Finished Chapters']];
// The same colors, named for a nonfiction book and a publication.
const legendWord = (k: PieceKind, w: string) => V().kind === 'novel' ? w : k === 'character' ? 'People' : k === 'scene' ? V().Scenes : k === 'chapter' && V().kind === 'publication' ? 'Issues Sent' : w;
const legendName = (k: PieceKind) => V().kind === 'novel' ? KIND_NAME[k] : k === 'character' ? 'Person' : k === 'scene' ? V().Scene : k === 'chapter' && V().kind === 'publication' ? 'Issue Sent' : KIND_NAME[k];
// A person in profile, looking forward, in a 500 by 600 box.
const HEAD = 'M150 600 C150 540 140 500 120 470 C60 400 40 320 48 240 C60 120 150 40 260 34 C350 30 410 80 425 160 C430 190 428 210 432 228 C440 255 458 280 470 300 C474 308 468 314 456 316 C446 318 442 322 444 330 C446 338 452 342 450 350 C448 356 440 358 442 364 C444 370 452 374 448 384 C446 400 444 414 432 428 C416 444 390 448 366 446 C350 446 338 456 336 476 L334 600 Z';
const n = (x: number) => x.toLocaleString();
const longDay = (at: string) => new Date(at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

function rng(seed: number) { let h = seed >>> 0 || 1; return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }

/** The places a piece can sit inside the head, crown first. The pieces grow smaller as the book grows, so there is always room. */
function cellsFor(count: number) {
  const ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  const path = typeof Path2D !== 'undefined' ? new Path2D(HEAD) : null;
  const inside = (x: number, y: number) => (ctx && path ? ctx.isPointInPath(path, x, y) : true);
  const R = rng(7919);
  for (let pitch = 21; pitch >= 4; pitch -= 1) {
    const cells: { x: number; y: number; o: number; r: number }[] = [];
    for (let y = 20 + pitch / 2; y < 584 - pitch / 2; y += pitch) for (let x = 30 + pitch / 2; x < 480; x += pitch) {
      if (inside(x, y)) cells.push({ x, y, o: Math.hypot((x - 240) * 1.05, (y - 150) * 1.25) + R() * pitch * 1.6, r: (R() - 0.5) * 6 });
    }
    if (cells.length >= Math.max(40, Math.ceil(count * 1.6))) { cells.sort((a, b) => a.o - b.o); return { cells, tile: pitch * 0.82 }; }
  }
  return { cells: [], tile: 6 };
}

export function LivingMosaic({ ctx }: { ctx: Ctx }) {
  const [m, setM] = useState<Mosaic | null>(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState<{ p: Piece; x: number; y: number } | null>(null);
  useEffect(() => {
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
    api.get(`/api/projects/${ctx.projectId}/mosaic${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`).then(setM).catch((e) => setError(e.message));
  }, [ctx.projectId]);
  const ink = useMemo(() => (m?.pieces ?? []).filter((p) => p.ink), [m]);
  const pencil = useMemo(() => (m?.pieces ?? []).filter((p) => !p.ink), [m]);
  const { cells, tile } = useMemo(() => cellsFor(ink.length), [ink.length]);
  // Pieces set since she last looked settle into place one by one, the mosaic's own moment. Read once per visit.
  const [since] = useState(() => { try { return localStorage.getItem(`ns-mosaic-seen-${ctx.projectId}`) ?? ''; } catch { return ''; } });
  useEffect(() => { if (m) { try { localStorage.setItem(`ns-mosaic-seen-${ctx.projectId}`, new Date().toISOString()); } catch { /* fine */ } } }, [m, ctx.projectId]);
  const fresh = useMemo(() => { const out = new Map<string, number>(); if (!since) return out; let k = 0; for (const p of ink) if (p.at > since && k < 60) out.set(p.id, k++); return out; }, [ink, since]);

  function open(p: Piece) {
    if (p.elementId) { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id: p.elementId })); } catch { /* ignore */ } ctx.go('brain'); }
    else if (p.sceneId) ctx.openScene(p.sceneId);
  }
  if (error) return <div className="content"><p className="muted">{error}</p></div>;
  if (!m) return <div className="content muted">Gathering your pieces…</div>;

  const R = rng(4242);
  const edge = cells.slice(ink.length, ink.length + 30);
  return (
    <div className="scroll">
      <div className="mosaic-view">
        <aside className="mosaic-side">
          <h1>{V().kind === 'novel' ? 'Your Story Taking Shape' : `Your ${V().Project} Taking Shape`}</h1>
          <p className="lead">{ctx.project.title}</p>
          <ul className="mosaic-legend" aria-label="What the Colors Mean">
            {LEGEND.map(([k, w]) => <li key={k}><i style={{ background: JEWEL[k] }} />{legendWord(k, w)}</li>)}
            <li className="gap" aria-hidden="true" />
            <li><i style={{ background: 'var(--jewel-sapphire)' }} />Set in Ink</li>
            <li><i className="loose" style={{ background: 'var(--jewel-sapphire)' }} />Still in Pencil, Resting Loose</li>
            <li><i className="room" />Room to Grow</li>
          </ul>
        </aside>
        <figure className="mosaic-art" aria-label={`Your Living Mosaic: ${n(m.ink)} pieces in ink and ${n(m.pencil)} in pencil`}>
          <svg viewBox="0 0 500 610" role="img" aria-hidden="true">
            <defs>
              <clipPath id="mosaic-head"><path d={HEAD} /></clipPath>
              <clipPath id="mosaic-above-shoulders"><rect x="0" y="0" width="500" height="586" /></clipPath>
              <filter id="mosaic-loose" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#1e102c" floodOpacity=".3" /></filter>
            </defs>
            <g clipPath="url(#mosaic-above-shoulders)">
              <path d={HEAD} className="mosaic-head" />
              <g clipPath="url(#mosaic-head)">
                {cells.map((c, i) => {
                  const p = ink[i];
                  const t = `rotate(${c.r} ${c.x} ${c.y})`;
                  return p
                    ? fresh.has(p.id)
                      // The rotation rides on the group, so the settling motion on the piece never undoes it.
                      ? <g key={i} transform={t}><rect className="piece settling" style={{ animationDelay: `${300 + fresh.get(p.id)! * 110}ms`, transformBox: 'fill-box', transformOrigin: 'center' }} x={c.x - tile / 2} y={c.y - tile / 2} width={tile} height={tile} rx={tile * 0.18} fill={JEWEL[p.kind]}
                          onMouseEnter={(e) => setOver({ p, x: e.clientX, y: e.clientY })} onMouseLeave={() => setOver(null)} onClick={() => open(p)} /></g>
                      : <rect key={i} className="piece" x={c.x - tile / 2} y={c.y - tile / 2} width={tile} height={tile} rx={tile * 0.18} fill={JEWEL[p.kind]} transform={t}
                        onMouseEnter={(e) => setOver({ p, x: e.clientX, y: e.clientY })} onMouseLeave={() => setOver(null)} onClick={() => open(p)} />
                    : <rect key={i} className={i < ink.length + 24 ? 'room near' : 'room'} x={c.x - tile / 2 + 0.6} y={c.y - tile / 2 + 0.6} width={tile - 1.2} height={tile - 1.2} rx={tile * 0.18} transform={t} />;
                })}
              </g>
            </g>
            {/* A clean shoulder line where the neck meets the body, instead of a fade. */}
            <path className="mosaic-shoulders" d="M14 609 C50 596 104 588 146 586 L338 586 C380 588 434 596 486 609" />
            {pencil.slice(0, 40).map((p, i) => {
              const c = edge[Math.floor(R() * Math.max(1, edge.length))] ?? cells[0] ?? { x: 250, y: 250 };
              const x = c.x + (R() - 0.5) * tile, y = c.y + (R() - 0.5) * tile, s = tile * 1.05;
              return (
                <g key={p.id} className="piece loose" transform={`translate(${x} ${y}) rotate(${(R() - 0.5) * 60})`} filter="url(#mosaic-loose)"
                  onMouseEnter={(e) => setOver({ p, x: e.clientX, y: e.clientY })} onMouseLeave={() => setOver(null)} onClick={() => open(p)}>
                  <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.18} fill={JEWEL[p.kind]} />
                  <rect x={-s / 2 + s * 0.2} y={-s / 2 + s * 0.2} width={s * 0.6} height={s * 0.6} rx={s * 0.08} fill="none" stroke="#fff" strokeOpacity=".85" strokeDasharray="2.5 2.5" />
                </g>
              );
            })}
          </svg>
          {over && (
            <div className="mosaic-tip" role="status" style={{ left: over.x + 16, top: over.y - 20 }}>
              <span className="k">{legendName(over.p.kind)}</span>
              <span className="t">{over.p.title}</span>
              <span className={over.p.ink ? 's ink' : 's pencil'}><i />{over.p.ink ? 'Decided' : 'Still in Pencil'}</span>
              <span className="o">{over.p.ink ? 'Set in ink' : 'Written'} on {longDay(over.p.at)}. Click to open it.</span>
            </div>
          )}
        </figure>
        <section className="mosaic-under" aria-label={V().kind === 'novel' ? 'Your Story in Numbers' : `Your ${V().Project} in Numbers`}>
          <div className="mosaic-nums">
            <div><span className="h">{V().kind === 'publication' ? 'Every Issue' : 'Manuscript'}</span><b>{n(m.words)}</b><span>Words Written</span></div>
            <div><span className="h">Decisions</span><b>{n(m.ink)}</b><span>In Ink</span></div>
            <div><span className="h">Possibilities</span><b>{n(m.pencil)}</b><span>In Pencil</span></div>
          </div>
          {m.grewToday && <p className="mosaic-grew"><b>{V().kind === 'novel' ? 'Your Story Grew Today.' : `Your ${V().Project} Grew Today.`}</b> {m.grewToday.sentence}</p>}
          {fresh.size > 0 && <p className="mosaic-grew small">{fresh.size === 1 ? 'One new piece set itself in' : `${fresh.size} new pieces set themselves in`} since you last looked.</p>}
        </section>
        {V().kind !== 'publication' && <><Units ctx={ctx} /><Stakes ctx={ctx} /></>}
      </div>
    </div>
  );
}

/** The stakes, scene by scene: every scene card's What's at Stake in This Scene, in story order, read as one line.
 *  Patterns show here that no single card can show: a run of the same stake, a stretch with none, stakes that grow. */
function Stakes({ ctx }: { ctx: Ctx }) {
  const [rows, setRows] = useState<{ id: string; title: string; beat: string | null; stake: string; start: string; end: string }[] | null>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/stakes`).then(setRows).catch(() => setRows([])); }, [ctx.projectId]);
  if (!rows || rows.length === 0) return null;
  const open = (id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
  return (
    <section className="stakes" aria-labelledby="stakes-h">
      <h2 id="stakes-h">The Stakes, Scene by Scene</h2>
      <p className="muted">Each scene card's <em>What's at Stake in This Scene</em>, in story order. Read them as one line to see whether the stakes grow, repeat or rest.</p>
      <ol className="stakes-list">
        {rows.map((r) => (
          <li key={r.id}>
            <button className="btn link" onClick={() => open(r.id)}>{r.title}</button>{r.beat && <span className="small muted"> {r.beat}</span>}
            <div className={r.stake ? 'stake-text' : 'stake-text empty'}>{r.stake || 'No stake named yet'}</div>
            {(r.start || r.end) && <div className="small muted">{r.start || '?'} to {r.end || '?'}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Scene and sequel, as they form: every scene card in story order, by act and beat. A scene has a goal, a
 *  conflict and a disaster; a sequel a reaction, a dilemma and a decision (Swain and Bickham). Each card shows
 *  which of its three parts it has, so she can watch the units of the story take shape. Never a score. */
function Units({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<{ acts: { name: string; cards: { id: string; title: string; beat: string | null; kind: 'scene' | 'sequel' | null; parts: { name: string; has: boolean }[]; written: boolean }[] }[] } | null>(null);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/units`).then(setD).catch(() => setD({ acts: [] })); }, [ctx.projectId]);
  if (!d || d.acts.length === 0) return null;
  const open = (id: string) => { try { sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })); } catch { /* ignore */ } ctx.go('brain'); };
  const all = d.acts.flatMap((a) => a.cards);
  const scenes = all.filter((c) => c.kind === 'scene').length, sequels = all.filter((c) => c.kind === 'sequel').length;
  return (
    <section className="units" aria-labelledby="units-h">
      <h2 id="units-h">Scene and Sequel, as They Form</h2>
      <p className="muted">Your story is built from small units into large ones: a beat (McKee's smallest change), a scene, a sequence of scenes, an act, the story. Here every scene card stands in story order, by act and beat. A scene has a <em>goal</em>, a <em>conflict</em> and a <em>disaster</em>; a sequel, the quieter unit after it, has a <em>reaction</em>, a <em>dilemma</em> and a <em>decision</em>, and the decision becomes the next scene's goal. The three marks on each piece show which parts it has so far.</p>
      <p className="small units-count">{scenes} {scenes === 1 ? 'scene' : 'scenes'} and {sequels} {sequels === 1 ? 'sequel' : 'sequels'} so far{all.length - scenes - sequels ? `, and ${all.length - scenes - sequels} still forming` : ''}.</p>
      {d.acts.map((a) => {
        const runs: { beat: string | null; cards: typeof a.cards }[] = [];
        for (const c of a.cards) { const last = runs.at(-1); if (last && last.beat === c.beat) last.cards.push(c); else runs.push({ beat: c.beat, cards: [c] }); }
        return (
          <div key={a.name} className="units-act">
            <h3>{a.name}</h3>
            <div className="units-runs">
              {runs.map((r, i) => (
                <div key={i} className="units-run" title={r.beat ?? undefined}>
                  {r.beat && <span className="units-beat">{r.beat}</span>}
                  <div className="units-pieces">
                    {r.cards.map((c) => (
                      <button key={c.id} type="button" className={`unit ${c.kind ?? 'forming'}${c.written ? ' written' : ''}`} onClick={() => open(c.id)}
                        aria-label={`${c.title}: ${c.kind === 'sequel' ? 'a sequel' : c.kind === 'scene' ? 'a scene' : 'still forming'}, ${c.parts.filter((p) => p.has).map((p) => p.name).join(', ') || 'no parts yet'}${c.written ? ', written' : ''}`}>
                        <span className="unit-tile" aria-hidden="true">{c.parts.map((p) => <i key={p.name} className={p.has ? 'has' : ''} />)}</span>
                        <span className="unit-name">{c.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <ul className="units-key small" aria-label="What the Pieces Mean">
        <li><span className="unit-tile scene-key" aria-hidden="true"><i className="has" /><i className="has" /><i className="has" /></span>A scene</li>
        <li><span className="unit-tile sequel-key" aria-hidden="true"><i className="has" /><i className="has" /><i className="has" /></span>A sequel</li>
        <li><span className="unit-tile forming-key" aria-hidden="true"><i /><i /><i /></span>Still forming</li>
        <li>A solid piece is written; an outlined one is planned.</li>
      </ul>
    </section>
  );
}
