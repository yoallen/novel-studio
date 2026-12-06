import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { download, SavedNote, type Saved } from './FilesView';
import {
  MUSES, MUSE_ORDER, INKS, INK_ORDER, TRIMS, TRIM_ORDER, TYPES, OPENINGS, OPENING_ORDER, BREAKS, BREAK_ORDER, RUNNING, FOLIOS,
  ORNAMENT_PATHS, bookDesignOf, type BookDesign as Design, type MuseKey, type OrnamentKey,
} from '../core/io/bookChoices';

// Book Design: how her book looks in print and as an e-book. The left column holds her choices; the right shows
// the book as it will print, set by the same typesetter that makes the PDF. Her manuscript is never changed.

interface Seg { t: string; f: 'R' | 'I' | 'B' | 'BI' | 'D'; sc?: boolean }
type Item = { k: 't'; x: number; y: number; s: number; segs: Seg[]; c?: 1; tr?: number } | { k: 'o'; o: OrnamentKey; x: number; y: number; w: number };
interface Page { side: 'recto' | 'verso'; folio: string | null; part: string; chapter?: number; items: Item[] }
interface Spread { w: number; h: number; ink: string; total: number; chapterStarts: number[]; chapters: { page: number; number: number; title: string }[]; feature: number; from: number; pages: Page[] }

const SC = 0.8;
const face = (type: Design['type'], f: Seg['f']) => {
  if (f === 'D') return { family: "'Libre Caslon Display', serif", style: 'normal', weight: 400 };
  const family = type === 'literata' ? "'Literata', serif" : "'Libre Caslon Text', serif";
  return { family, style: f === 'I' || f === 'BI' ? 'italic' : 'normal', weight: f === 'B' || f === 'BI' ? (type === 'literata' ? 600 : 700) : 400 };
};

function PageSvg({ page, w, h, ink, type, label }: { page: Page | null; w: number; h: number; ink: string; type: Design['type']; label: string }) {
  if (!page) return <div className={`bd-page empty`} style={{ aspectRatio: `${w} / ${h}` }} aria-hidden="true" />;
  return (
    <svg className={`bd-page ${page.side}`} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <rect width={w} height={h} fill="#fffdf9" />
      {page.items.map((it, i) => {
        if (it.k === 'o') {
          const d = ORNAMENT_PATHS[it.o]; if (!d) return null; const k = it.w / 60;
          return <path key={i} d={d} fill={ink} transform={`translate(${it.x - 30 * k} ${it.y - 7 * k}) scale(${k})`} />;
        }
        return (
          <text key={i} x={it.x} y={it.y} fill={it.c ? ink : '#1a1a1a'} style={{ whiteSpace: 'pre' }}>
            {it.segs.map((g, j) => {
              const fc = face(type, g.f); const tr = g.sc || it.tr ? it.tr ?? it.s * 0.06 : 0;
              return <tspan key={j} fontFamily={fc.family} fontStyle={fc.style} fontWeight={fc.weight} fontSize={g.sc ? it.s * SC : it.s} letterSpacing={tr || undefined}>{g.sc ? g.t.toUpperCase() : g.t}</tspan>;
            })}
          </text>
        );
      })}
    </svg>
  );
}

const museStyle: Record<MuseKey, React.CSSProperties> = {
  erato: { fontFamily: 'var(--book)', fontStyle: 'italic' },
  melpomene: { fontFamily: 'var(--display)' },
  thalia: { fontFamily: 'var(--prose)' },
  calliope: { fontFamily: 'var(--display)', fontVariant: 'small-caps', letterSpacing: '0.12em' },
  clio: { fontFamily: 'var(--book)' },
};

/** One of Your Choices: its name, what it is set to, and when opened, the ways it can be set. */
function Choice<K extends string>({ id, label, value, options, current, onPick, open, setOpen }: { id: string; label: string; value: string; options: [K, string, string?][]; current: K; onPick: (k: K) => void; open: string | null; setOpen: (s: string | null) => void }) {
  const isOpen = open === id;
  return (
    <div className="bd-choice">
      <div className="bd-choice-label" id={`bd-${id}`}>{label}</div>
      <button className="bd-choice-value" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}>{value}</button>
      {isOpen && (
        <div className="bd-options" role="radiogroup" aria-labelledby={`bd-${id}`}>
          {options.map(([k, name, line]) => (
            <button key={k} role="radio" aria-checked={k === current} className="bd-option" onClick={() => { onPick(k); setOpen(null); }}>
              <span>{name}</span>{line && <span className="small muted">{line}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookDesign({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<Design>(() => bookDesignOf(ctx.settings?.bookDesign));
  const [spread, setSpread] = useState<Spread | null>(null);
  const [at, setAt] = useState<number | null>(null); // the left page of the spread shown; null: the featured spread
  const [jump, setJump] = useState<number | null>(null); // a chapter, by number, to open at
  const [every, setEvery] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [matter, setMatter] = useState(false);
  const [busy, setBusy] = useState<'' | 'pdf' | 'epub'>('');
  const [made, setMade] = useState<{ r: { filename: string; mime: string; data: string }; saved: Saved; what: string } | null>(null);
  const [error, setError] = useState('');
  const saveTimer = useRef<number | undefined>(undefined);
  const designRef = useRef(d);

  const change = (next: Design) => {
    setD(next); designRef.current = next;
    window.clearTimeout(saveTimer.current);
    ctx.setSaveState({ state: 'unsaved' });
    saveTimer.current = window.setTimeout(async () => {
      try { ctx.setSaveState({ state: 'saving' }); await api.patch(`/api/projects/${ctx.projectId}/settings`, { bookDesign: designRef.current }); ctx.setSaveState({ state: 'saved' }); void ctx.refreshProject(); }
      catch (e) { ctx.setSaveState({ state: 'error', message: (e as Error).message }); }
    }, 500);
  };
  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  // Set the pages whenever a choice changes, a moment after the last change.
  useEffect(() => {
    let live = true;
    const t = window.setTimeout(() => {
      api.post(`/api/projects/${ctx.projectId}/book-design/pages`, { design: d, from: at ?? undefined, chapter: jump ?? undefined, count: 2 })
        .then((s: Spread) => { if (live) { setSpread(s); setError(''); if (jump !== null) { setJump(null); setAt(s.from); } } })
        .catch((e) => live && setError(e.message));
    }, 250);
    return () => { live = false; window.clearTimeout(t); };
  }, [d, at, jump, ctx.projectId]);

  async function make(format: 'pdf' | 'epub') {
    setBusy(format); setError('');
    try {
      const r = await api.post(`/api/projects/${ctx.projectId}/book-design/make`, { design: d, format });
      const saved = await download(r);
      setMade({ r, saved, what: format === 'pdf' ? 'The print PDF' : 'The e-book' });
    } catch (e) { setError((e as Error).message); }
    setBusy('');
  }

  const museName = MUSES[d.muse].name;
  const left = spread?.pages[0] ?? null;
  // Spreads are a left-hand page and the right-hand page after it. The first page of a book has no left.
  const leftIsVerso = left?.side === 'verso';
  const pages: [Page | null, Page | null] = leftIsVerso ? [left, spread?.pages[1] ?? null] : [null, left];
  const leftIndex = spread ? (leftIsVerso ? spread.from : spread.from - 1) : 0;
  const pageWord = (i: number) => (i >= 0 && spread && i < spread.total ? i + 1 : null);
  const shown = [pageWord(leftIndex), pageWord(leftIndex + 1)].filter((x): x is number => x !== null);
  const status = spread ? `${museName} in ${INKS[d.ink].name}. ${shown.length === 2 ? `Pages ${shown[0]} and ${shown[1]}` : `Page ${shown[0]}`} of ${spread.total.toLocaleString()}` : `${museName} in ${INKS[d.ink].name}.`;
  const go = (leftPage: number) => { setAt(Math.max(0, leftPage % 2 === 1 ? leftPage : leftPage - 1)); };
  const chapters = useMemo(() => spread?.chapters ?? [], [spread]);
  const matterSummary = [d.matter.titlePage && 'Title page', d.matter.copyright && 'copyright', d.matter.dedication.trim() && 'dedication', d.matter.alsoBy.trim() && 'also by', d.matter.acknowledgments.trim() && 'acknowledgments', d.matter.about.trim() && 'about you'].filter(Boolean).join(', ') || 'None';
  const set = <K extends keyof Design>(k: K, v: Design[K]) => change({ ...d, [k]: v });
  const setM = <K extends keyof Design['matter']>(k: K, v: Design['matter'][K]) => change({ ...d, matter: { ...d.matter, [k]: v } });

  return (
    <div className="scroll"><div className="book-design">
      <aside className="bd-choices" aria-label="Choices">
        <h1>Book Design</h1>
        <p className="bd-lead">How your book looks in print and as an e-book.</p>

        <h2 className="bd-h">Muses</h2>
        <div className="bd-muses" role="radiogroup" aria-label="Muses">
          {MUSE_ORDER.map((k) => (
            <button key={k} role="radio" aria-checked={d.muse === k} className="bd-muse" onClick={() => change({ ...d, ...MUSES[k].look })}>
              <span className="bd-muse-name" style={museStyle[k]}>{MUSES[k].name}</span>
              <span className="bd-muse-line">{MUSES[k].line}</span>
            </button>
          ))}
        </div>

        <h2 className="bd-h">Ink</h2>
        <div className="bd-inks" role="radiogroup" aria-label="Ink">
          {INK_ORDER.map((k) => <button key={k} role="radio" aria-checked={d.ink === k} className="bd-ink" style={{ color: INKS[k].hex }} title={INKS[k].line} onClick={() => set('ink', k)}>{INKS[k].name}</button>)}
        </div>

        <h2 className="bd-h">Your Choices</h2>
        <Choice id="trim" label="Trim Size" value={`${TRIMS[d.trim].name}, ${TRIMS[d.trim].line}`} current={d.trim} onPick={(k) => set('trim', k)} open={open} setOpen={setOpen} options={TRIM_ORDER.map((k) => [k, TRIMS[k].name, TRIMS[k].line])} />
        <Choice id="type" label="Type" value={TYPES[d.type].name} current={d.type} onPick={(k) => set('type', k)} open={open} setOpen={setOpen} options={(['caslon', 'literata'] as const).map((k) => [k, TYPES[k].name, TYPES[k].line])} />
        <Choice id="opening" label="Chapter Openings" value={`${OPENINGS[d.opening].line}${d.dropCap ? ', drop cap' : ''}`} current={d.opening} onPick={(k) => set('opening', k)} open={open} setOpen={setOpen} options={OPENING_ORDER.map((k) => [k, OPENINGS[k].name, OPENINGS[k].line])} />
        <Choice id="break" label="Scene Breaks" value={BREAKS[d.sceneBreak].name} current={d.sceneBreak} onPick={(k) => set('sceneBreak', k)} open={open} setOpen={setOpen} options={BREAK_ORDER.map((k) => [k, BREAKS[k].name])} />

        <div className="bd-choice">
          <div className="bd-choice-label" id="bd-matter">Front and Back Matter</div>
          <button className="bd-choice-value" aria-expanded={matter} onClick={() => setMatter(!matter)}>{matterSummary}</button>
          {matter && (
            <div className="bd-matter" aria-labelledby="bd-matter" role="group">
              <label className="check"><input type="checkbox" checked={d.matter.titlePage} onChange={(e) => setM('titlePage', e.target.checked)} /> Title page</label>
              <label className="check"><input type="checkbox" checked={d.matter.copyright} onChange={(e) => setM('copyright', e.target.checked)} /> Copyright page</label>
              {d.matter.copyright && (
                <label className="bd-field"><span>Copyright page wording <span className="faint">(leave it blank for the usual wording, with your name and the year)</span></span>
                  <textarea rows={3} value={d.matter.copyrightText} onChange={(e) => setM('copyrightText', e.target.value)} /></label>
              )}
              <label className="bd-field"><span>Dedication</span><textarea rows={2} value={d.matter.dedication} placeholder="For my grandchildren" onChange={(e) => setM('dedication', e.target.value)} /></label>
              <label className="bd-field"><span>Acknowledgments</span><textarea rows={3} value={d.matter.acknowledgments} onChange={(e) => setM('acknowledgments', e.target.value)} /></label>
              <label className="bd-field"><span>About the Author</span><textarea rows={3} value={d.matter.about} onChange={(e) => setM('about', e.target.value)} /></label>
              <label className="bd-field"><span>Also By <span className="faint">(your other books, one to a line)</span></span><textarea rows={2} value={d.matter.alsoBy} onChange={(e) => setM('alsoBy', e.target.value)} /></label>
            </div>
          )}
        </div>

        <button className="btn link bd-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fewer Choices' : 'More Choices'}</button>
        {more && (<>
          <Choice id="drop" label="Drop Cap" value={d.dropCap ? 'A large first letter, three lines tall' : 'No drop cap'} current={d.dropCap ? 'yes' : 'no'} onPick={(k) => set('dropCap', k === 'yes')} open={open} setOpen={setOpen} options={[['yes', 'A large first letter, three lines tall'], ['no', 'No drop cap']]} />
          <Choice id="heads" label="Running Heads" value={RUNNING[d.runningHeads].name} current={d.runningHeads} onPick={(k) => set('runningHeads', k)} open={open} setOpen={setOpen} options={(['author-title', 'title-chapter', 'none'] as const).map((k) => [k, RUNNING[k].name])} />
          <Choice id="folio" label="Page Numbers" value={FOLIOS[d.folio].name} current={d.folio} onPick={(k) => set('folio', k)} open={open} setOpen={setOpen} options={(['outside-foot', 'center-foot', 'outside-head'] as const).map((k) => [k, FOLIOS[k].name])} />
          <Choice id="recto" label="Chapters Begin" value={d.rectoChapters ? 'On a right-hand page' : 'On the next page'} current={d.rectoChapters ? 'recto' : 'next'} onPick={(k) => set('rectoChapters', k === 'recto')} open={open} setOpen={setOpen} options={[['next', 'On the next page', 'the usual way for a novel'], ['recto', 'On a right-hand page', 'grander, and it adds blank pages']]} />
        </>)}
      </aside>

      <section className="bd-book" aria-label="Your book">
        <div className="bd-book-head">
          <h2 className="bd-title">{ctx.project?.title}</h2>
          <p className="bd-status" aria-live="polite">{status}</p>
        </div>
        {error && <div className="notice error" role="alert">{error}</div>}
        <div className="bd-spread" style={{ ['--trim' as string]: spread ? `${spread.w} / ${spread.h}` : '2 / 3' }}>
          {spread ? (<>
            <PageSvg page={pages[0]} w={spread.w} h={spread.h} ink={spread.ink} type={d.type} label={`Page ${leftIndex + 1}`} />
            <PageSvg page={pages[1]} w={spread.w} h={spread.h} ink={spread.ink} type={d.type} label={`Page ${leftIndex + 2}`} />
          </>) : <p className="muted bd-setting">Setting your pages…</p>}
        </div>
        {every && spread && (
          <nav className="bd-pager" aria-label="Every page">
            <button className="btn small" disabled={leftIndex <= 0} onClick={() => go(leftIndex - 2)}>Previous Pages</button>
            <label className="bd-jump">Go to <select value="" onChange={(e) => e.target.value && setJump(Number(e.target.value))}>
              <option value="">a chapter</option>
              {chapters.map((c) => <option key={c.page} value={c.number}>Chapter {c.number}{c.title ? `: ${c.title}` : ''}</option>)}
            </select></label>
            <button className="btn small" disabled={leftIndex + 2 >= spread.total} onClick={() => go(leftIndex + 2)}>Next Pages</button>
          </nav>
        )}
        <div className="bd-foot">
          <p className="muted small">Your manuscript stays as you wrote it.</p>
          <div className="row bd-actions">
            <button className="btn link" aria-pressed={every} onClick={() => { setEvery(!every); if (every) setAt(null); }}>{every ? 'Back to the Opening' : 'See Every Page'}</button>
            <button className="btn link" disabled={!!busy} onClick={() => void make('epub')}>{busy === 'epub' ? 'Making the E-book…' : 'Make the E-book'}</button>
            <button className="btn write" disabled={!!busy} onClick={() => void make('pdf')}>{busy === 'pdf' ? 'Making the Print PDF…' : 'Make the Print PDF'}</button>
          </div>
        </div>
        {made && <div className="bd-made"><strong>{made.what} is ready.</strong> <SavedNote saved={made.saved} onAgain={() => void download(made.r).then((saved) => setMade({ ...made, saved }))} /></div>}
      </section>
    </div></div>
  );
}
