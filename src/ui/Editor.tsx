// The page itself: the manuscript editor (TipTap), how it saves, page sheets, notes for later and the spelling check.
// Developer Guide: "The Manuscript and How Saving Works".
import { dateAndTime } from './clock';
import { V } from './vocab';
import { cleanText } from '../core/cleantext';
import { tagWord } from '../core/labels';
import { doorClosed } from '../core/goals';
import { withoutLater } from '../core/later';
import { LaterNotes } from './laterMarks';
import { PageBreak } from './pageBreak';
import { speller, addToBook, addToMine } from './spelling';
import { lookUpWord } from './WordsPanel';
import { Extension } from '@tiptap/core';
import { AddToBrain } from './AddToBrain';
import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { api, ApiError } from './api';
import type { Ctx } from './App';
import { registerFlush, registerEditor, selectRange, textMap, currentEditor } from './flush';
import { PageSheets, pagesKey, fitSheets, type PageInfo } from './pageSheets';
import { pagePlace, pageLine, WORDS_PER_PAGE, type OutlineChapter } from '../core/pages';

// Saving model (R-B-005, R-B-006):
//  - every pause of under a second writes the text to the crash-safe journal, and the indicator says Saved;
//  - after a longer pause, on leaving the scene, or on closing the window, it is committed as a revision;
//  - two windows can never silently overwrite each other: a stale commit is refused and both versions are shown.
const JOURNAL_MS = 700;
const COMMIT_MS = 20_000;

export function Editor({ ctx, sceneId, onChanged, onWords, quiet, chapters, onNewChapter }: { ctx: Ctx; sceneId: string; onChanged: () => void; onWords?: (n: number) => void; quiet?: boolean; chapters?: OutlineChapter[]; onNewChapter?: () => void }) {
  const [scene, setScene] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [words, setWords] = useState(0);
  const [recovery, setRecovery] = useState<any>(null);
  const [conflict, setConflict] = useState<any>(null);
  const [error, setError] = useState('');
  const version = useRef(0);
  const committedJson = useRef('');
  const dirty = useRef(false);
  const journalTimer = useRef<number>();
  const commitTimer = useRef<number>();
  const cursorTimer = useRef<number>();
  const sessionStarted = useRef(false);
  const busy = useRef<Promise<void> | null>(null);
  // The latest text lives in a ref so it can still be saved after the editor itself is torn down.
  const latest = useRef<unknown>(null);
  const recoveryPending = useRef(false);
  // Words pasted in since the last commit, less words cut out (moving a passage is not new writing either
  // way). Pasted words are kept in the scene but never counted as words written.
  const pasted = useRef(0);
  const cutBank = useRef(0);
  // Until the page can take typing, say so: nothing typed before then can be lost.
  const [opening, setOpening] = useState(true);
  // Where this scene sits in the book's pages. Read by the page plugin on every change.
  const pageInfo = useRef<PageInfo | null>(null);
  const [pageExt] = useState(() => PageSheets(pageInfo));
  // Add to Story Brain: selected words, from Ctrl+Shift+A or a right-click on them.
  const [chosen, setChosen] = useState(false);
  const [adding, setAdding] = useState<{ text: string; at: { left: number; top: number } } | null>(null);
  const [pageMenu, setPageMenu] = useState<{ left: number; top: number; word?: string; spell?: { text: string; from: number; to: number; suggestions: string[] } } | null>(null);
  const openAdd = useRef<() => boolean>(() => false);
  const [addExt] = useState(() => Extension.create({ name: 'addToBrain', addKeyboardShortcuts: () => ({ 'Mod-Shift-a': () => openAdd.current() }) }));
  const pageRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false }), Placeholder.configure({ placeholder: 'Write anything. A sentence counts.' }), LaterNotes, PageBreak, pageExt, addExt],
    content: { type: 'doc', content: [] },
    editable: false,
    editorProps: {
      // Clean paste: nothing invisible comes onto the page with what she pastes.
      transformPastedText: (text) => cleanText(text),
      transformPastedHTML: (html) => cleanText(html),
      handlePaste: (_view, _event, slice) => {
        const n = countWords(slice.content.textBetween(0, slice.content.size, '\n', ' '));
        const moved = Math.min(n, cutBank.current);
        cutBank.current -= moved; pasted.current += n - moved;
        return false;
      },
      handleDOMEvents: {
        cut: (view) => { const { from, to } = view.state.selection; cutBank.current += countWords(view.state.doc.textBetween(from, to, '\n', ' ')); return false; },
      },
    },
    onUpdate: ({ editor: ed }) => {
      latest.current = ed.getJSON();
      dirty.current = true;
      const n = countWords(ed.getText({ blockSeparator: '\n' }));
      setWords(n); onWords?.(n);
      ctx.setSaveState({ state: 'unsaved' });
      if (!sessionStarted.current) { sessionStarted.current = true; api.post(`/api/projects/${ctx.projectId}/sessions/start`).catch(() => {}); }
      window.clearTimeout(journalTimer.current);
      journalTimer.current = window.setTimeout(() => void journal(), JOURNAL_MS);
      window.clearTimeout(commitTimer.current);
      commitTimer.current = window.setTimeout(() => void commit(), COMMIT_MS);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to } = ed.state.selection;
      ctx.cursorRef.current = { from, to };
      setChosen(from !== to);
      window.clearTimeout(cursorTimer.current);
      cursorTimer.current = window.setTimeout(() => {
        api.put(`/api/projects/${ctx.projectId}/writing-state`, { sceneId, cursor: { from, to }, view: { scrollTop: document.querySelector('.pagewrap')?.scrollTop ?? 0 } }).catch(() => {});
      }, 800);
    },
  });

  useEffect(() => { registerEditor(editor ?? null); return () => registerEditor(null); }, [editor]);

  // The box opens just under the selected words, kept inside the window.
  openAdd.current = () => {
    if (!editor || !sceneId) return false;
    const { from, to, empty } = editor.state.selection;
    const text = editor.state.doc.textBetween(from, to, ' ', ' ').replace(/\[\[|\]\]/g, '').trim();
    if (empty || !text) return false;
    const end = editor.view.coordsAtPos(to);
    const left = Math.max(12, Math.min(end.left - 40, window.innerWidth - 360));
    const top = Math.min(end.bottom + 10, window.innerHeight - 380);
    setAdding({ text: text.slice(0, 2000), at: { left, top } });
    return true;
  };
  useEffect(() => {
    const dom = editor?.view.dom;
    if (!dom) return;
    // Right-click: with words chosen, Add to Story Brain; with none, Start a New Page Here.
    const onMenu = (e: MouseEvent) => {
      const at = editor?.view.posAtCoords({ left: e.clientX, top: e.clientY });
      // A word the spelling check does not know comes first: its suggestions, and ways to teach it the word.
      const sp = speller();
      const word = sp && at && editor?.isEditable && editor.view.dom.getAttribute('spellcheck') !== 'false' ? wordAt(editor.state.doc, at.pos) : null;
      const wrong = word && sp!.isMisspelled(word.text) ? word : null;
      const sel = editor?.state.selection;
      if (!wrong && openAdd.current()) { e.preventDefault(); return; }
      if (wrong && sel && !sel.empty && !(sel.from === wrong.from && sel.to === wrong.to) && openAdd.current()) { e.preventDefault(); return; }
      if (!editor?.isEditable) return;
      if (at) editor.commands.setTextSelection(at.pos);
      e.preventDefault();
      const near = at && editor ? wordAt(editor.state.doc, at.pos) : null;
      setPageMenu({ word: near?.text, left: Math.min(e.clientX, window.innerWidth - 280), top: Math.min(e.clientY, window.innerHeight - (wrong ? 400 : 130)), spell: wrong ? { ...wrong, suggestions: sp!.suggestions(wrong.text) } : undefined });
    };
    dom.addEventListener('contextmenu', onMenu);
    return () => dom.removeEventListener('contextmenu', onMenu);
  }, [editor]);

  // Door closed or a sprint running: no red underlines on the page. Spelling waits for December.
  const hush = !!quiet || doorClosed(ctx.settings);
  useEffect(() => { editor?.view.dom.setAttribute('spellcheck', hush ? 'false' : 'true'); }, [editor, hush]);

  // Today's goal, as Where was I? works it out (a day she set, or an even share of what is left).
  const [target, setTarget] = useState<number | null>(null);
  useEffect(() => {
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
    const load = () => api.get(`/api/projects/${ctx.projectId}/progress${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`).then((r) => setTarget(r.dailyGoal ?? null)).catch(() => setTarget(null));
    void load();
    // A new day brings a new goal, even with the page left open overnight.
    const t = window.setInterval(() => void load(), 5 * 60_000);
    return () => window.clearInterval(t);
  }, [ctx.projectId, ctx.settings]);

  async function journal(opts: { keepalive?: boolean } = {}) {
    if (!dirty.current || !latest.current || recoveryPending.current) return;
    try {
      await api.put(`/api/scenes/${sceneId}/autosave`, { doc: latest.current, baseVersion: version.current }, opts);
      ctx.setSaveState({ state: 'saved' });
    } catch (e) { ctx.setSaveState({ state: 'error', message: e instanceof ApiError && e.status === 0 ? 'Not saved: service unreachable' : 'Not saved' }); }
  }

  async function commit(opts: { keepalive?: boolean } = {}) {
    if (!latest.current || recoveryPending.current) return;
    const docJson = JSON.stringify(latest.current);
    if (docJson === committedJson.current) { dirty.current = false; return; }
    if (busy.current) await busy.current;
    const run = (async () => {
      try {
        const p = pasted.current;
        const saved = await api.put(`/api/scenes/${sceneId}/prose`, { doc: JSON.parse(docJson), expectVersion: version.current, ...(p > 0 ? { pasted: p } : {}) }, opts);
        pasted.current = Math.max(0, pasted.current - p);
        version.current = saved.prose_version;
        committedJson.current = docJson;
        dirty.current = JSON.stringify(latest.current) !== docJson;
        if (!dirty.current) ctx.setSaveState({ state: 'saved' });
        onChanged();
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) setConflict({ mine: JSON.parse(docJson), theirs: e.detail?.current });
        else ctx.setSaveState({ state: 'error', message: e instanceof ApiError && e.status === 0 ? 'Not saved: service unreachable' : 'Not saved' });
      }
    })();
    busy.current = run;
    await run;
    busy.current = null;
  }

  // Load the scene, offer recovery of uncommitted typing, and put the cursor back where it was.
  useEffect(() => {
    let alive = true;
    if (!editor) return;
    setOpening(true);
    (async () => {
      try {
        const [s, ws, recs] = await Promise.all([
          api.get(`/api/scenes/${sceneId}`),
          api.get(`/api/projects/${ctx.projectId}/writing-state`),
          api.get(`/api/projects/${ctx.projectId}/recoveries`),
        ]);
        if (!alive) return;
        setScene(s); setTitle(s.title); titleRef.current = s.title; savedTitle.current = s.title; setWords(s.word_count);
        version.current = s.prose_version;
        committedJson.current = JSON.stringify(s.doc);
        editor.commands.setContent(s.doc, { emitUpdate: false });
        latest.current = s.doc;
        const rec = recs.find((r: any) => r.scene_id === sceneId);
        if (rec) {
          // Nothing may overwrite kept typing until she has chosen: the page stays read-only meanwhile.
          recoveryPending.current = true;
          setRecovery(await api.get(`/api/scenes/${sceneId}/recovery`));
          setOpening(false);
          return;
        }
        editor.setEditable(true); setOpening(false);
        if (findLater(sceneId)) { ctx.setSaveState({ state: 'saved' }); return; }
        const cur = ws?.state?.sceneId === sceneId ? ws.state.cursor : null;
        const size = editor.state.doc.content.size;
        if (cur && typeof cur.from === 'number') {
          editor.commands.setTextSelection({ from: Math.min(cur.from, size), to: Math.min(cur.to ?? cur.from, size) });
          editor.commands.scrollIntoView();
        } else editor.commands.focus('end');
        editor.commands.focus();
        ctx.setSaveState({ state: 'saved' });
        api.put(`/api/projects/${ctx.projectId}/writing-state`, { sceneId }).catch(() => {});
      } catch (e) { if (alive) setError((e as Error).message); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, sceneId]);

  // Commit when leaving the scene or closing the window.
  useEffect(() => {
    registerFlush(async () => { if (dirty.current) { await journal(); await commit(); } });
    // Journal first, then commit: if the commit is refused (another window) or never arrives, the typing
    // is still in the journal and is offered back the next time the scene opens.
    const flush = () => { if (dirty.current) void journal({ keepalive: true }).then(() => commit({ keepalive: true })); };
    window.addEventListener('pagehide', flush);
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
      window.clearTimeout(journalTimer.current); window.clearTimeout(commitTimer.current); window.clearTimeout(cursorTimer.current);
      registerFlush(null);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // The title is saved from a ref, so a quick Enter or a click elsewhere can never save a stale value.
  const titleRef = useRef('');
  // A name given elsewhere (a piece taking its headline) shows above the page at once, unless she is typing a name here.
  useEffect(() => {
    const f = (e: Event) => { const d = (e as CustomEvent).detail as { id: string; title: string }; if (d?.id !== sceneId || document.activeElement?.classList.contains('scene-title')) return; setTitle(d.title); titleRef.current = d.title; savedTitle.current = d.title; };
    window.addEventListener('ns-scene-renamed', f);
    return () => window.removeEventListener('ns-scene-renamed', f);
  }, [sceneId]);
  const savedTitle = useRef('');
  async function saveTitle() {
    const t = titleRef.current.trim();
    if (!t) { setTitle(savedTitle.current); titleRef.current = savedTitle.current; return; }
    if (t === savedTitle.current) return;
    savedTitle.current = t;
    try { await api.patch(`/api/scenes/${sceneId}`, { title: t }); onChanged(); }
    catch (e) { savedTitle.current = ''; setError((e as Error).message); }
  }

  async function useRecovered() {
    if (!editor || !recovery) return;
    editor.commands.setContent(recovery.doc, { emitUpdate: false });
    latest.current = recovery.doc;
    dirty.current = true;
    recoveryPending.current = false;
    setRecovery(null);
    await commit();
    editor.setEditable(true); setOpening(false); editor.commands.focus('end');
  }
  async function keepSaved() {
    // The kept typing is saved as an earlier version first, so choosing never discards anything.
    if (recovery) {
      try {
        const cur = await api.get(`/api/scenes/${sceneId}`);
        const saved = await api.put(`/api/scenes/${sceneId}/prose`, { doc: recovery.doc, expectVersion: cur.prose_version, reason: 'kept typing (not chosen)' });
        const back = await api.put(`/api/scenes/${sceneId}/prose`, { doc: cur.doc, expectVersion: saved.prose_version, reason: 'kept the saved version' });
        version.current = back.prose_version; committedJson.current = JSON.stringify(back.doc); latest.current = back.doc;
      } catch { /* fall through: the journal entry stays until she decides again */ return; }
    }
    recoveryPending.current = false; setRecovery(null);
    editor?.setEditable(true); setOpening(false); editor?.commands.focus('end');
  }

  async function resolveConflict(choice: 'mine' | 'theirs' | 'both') {
    if (!editor || !conflict) return;
    const theirs = conflict.theirs;
    if (choice === 'theirs') {
      version.current = theirs.version; committedJson.current = JSON.stringify(theirs.doc);
      editor.commands.setContent(theirs.doc, { emitUpdate: false }); latest.current = theirs.doc; dirty.current = false; ctx.setSaveState({ state: 'saved' });
    } else if (choice === 'mine') {
      version.current = theirs.version; setConflict(null); await commit(); return;
    } else {
      const mine = latest.current;
      const copy = await api.post(`/api/chapters/${scene.chapter_id}/scenes`, { title: `${scene.title} (My Version)`, doc: mine, afterSceneId: sceneId });
      version.current = theirs.version; committedJson.current = JSON.stringify(theirs.doc);
      editor.commands.setContent(theirs.doc, { emitUpdate: false }); latest.current = theirs.doc; dirty.current = false; ctx.setSaveState({ state: 'saved' });
      onChanged();
      setConflict(null);
      ctx.openScene(copy.id);
      return;
    }
    setConflict(null);
  }

  const place = chapters ? pagePlace(chapters, sceneId, words) : null;
  const lastPage = place ? place.firstPage + Math.max(0, Math.floor((place.offset + Math.max(words, 1) - 1) / WORDS_PER_PAGE) - Math.floor(place.offset / WORDS_PER_PAGE)) : null;
  const firstIsWhole = place ? place.offset % WORDS_PER_PAGE === 0 : true;
  // Tell the page plugin when the scene's place in the book moves (an earlier scene grew, say).
  useEffect(() => {
    const next = place ? { offset: place.offset, chapterStart: place.chapterStart } : null;
    const cur = pageInfo.current;
    if (cur?.offset === next?.offset && cur?.chapterStart === next?.chapterStart) return;
    pageInfo.current = next;
    if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(pagesKey, true));
  });
  // Keep every whole sheet letter-shaped as the words change and the window resizes.
  useEffect(() => {
    if (!editor) return;
    let raf = 0;
    const fit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (pageRef.current) fitSheets(pageRef.current, firstIsWhole); }); };
    fit();
    editor.on('update', fit);
    window.addEventListener('resize', fit);
    return () => { cancelAnimationFrame(raf); editor.off('update', fit); window.removeEventListener('resize', fit); };
  }, [editor, firstIsWhole, place?.firstPage, opening]);

  return (
    <>
    <div className="page" ref={pageRef} data-opening={opening || undefined} data-pages={place ? 'on' : undefined}>
      {error && <div className="notice error" role="alert">{error}</div>}
      {opening && <p className="opening" role="status">Opening the page…</p>}
      {scene?.reserved && <p className="hers" style={{ marginBottom: '1rem' }}>{tagWord(scene.reserved)}</p>}
      <input className="scene-title" aria-label={`${V().Scene} Title`} title={`Click to rename this ${V().scene}`} disabled={!scene} value={title} onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; }} onBlur={() => void saveTitle()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void saveTitle(); editor?.commands.focus(); } }} />
      <EditorContent editor={editor} />
      {place && lastPage != null && <div className="sheet-end" aria-hidden="true"><span className="sheet-fill" /><span className="sheet-foot">{lastPage}</span></div>}

      {pageMenu && (
        <div className="page-menu-cover" onMouseDown={() => setPageMenu(null)}>
          <div role="menu" aria-label="On the Page" className="page-menu" style={{ left: pageMenu.left, top: pageMenu.top }} onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') setPageMenu(null); }}>
            {pageMenu.spell && (() => { const w = pageMenu.spell; const done = () => { setPageMenu(null); editor?.commands.focus(); }; return (<>
              <p className="page-menu-word">"{w.text}" is not in the spelling list.</p>
              {w.suggestions.length ? w.suggestions.map((g, i) => <button key={g} role="menuitem" className="spell-suggest" autoFocus={i === 0} onClick={() => { editor?.chain().focus().insertContentAt({ from: w.from, to: w.to }, g).run(); setPageMenu(null); }}>{g}</button>) : <p className="page-menu-none">No suggestions.</p>}
              <button role="menuitem" onClick={() => { void addToBook(ctx.projectId, ctx.settings, w.text).then(() => ctx.refreshProject()); done(); }}>Add to This Book's Words</button>
              <button role="menuitem" onClick={() => { void addToMine(w.text); done(); }}>Add to My Dictionary</button>
              <button role="menuitem" onClick={done}>Ignore Here</button>
              <hr className="page-menu-rule" />
            </>); })()}
            {pageMenu.word && <button role="menuitem" autoFocus={!pageMenu.spell} onClick={() => { lookUpWord(pageMenu.word!); setPageMenu(null); }}>Look Up "{pageMenu.word}" <span className="faint small">Shift+F7</span></button>}
            <button role="menuitem" autoFocus={!pageMenu.spell && !pageMenu.word} onKeyDown={(e) => { if (e.key === 'Escape') setPageMenu(null); }} onClick={() => { editor?.commands.focus(); (editor?.commands as any)?.setPageBreak(); setPageMenu(null); }}>Start a New Page Here <span className="faint small">Ctrl+Enter</span></button>
          </div>
        </div>
      )}
      {adding && (
        <AddToBrain ctx={ctx} text={adding.text} at={adding.at} bornIn={sceneId ? { sceneId, title: titleRef.current || title || 'this scene' } : null}
          onClose={() => { setAdding(null); editor?.commands.focus(); }} />
      )}
      {recovery && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="rec-h"><div className="dialog">
          <h2 id="rec-h">Typing From {dateAndTime(new Date(recovery.saved_at))} Was Kept</h2>
          <p>The program closed before this typing became a saved version. Nothing has been lost. Choose which one to keep; the other stays in this scene's earlier versions.</p>
          <h3>Kept Typing</h3><blockquote className="tail">{recovery.text.slice(-600) || '(empty)'}</blockquote>
          <div className="row"><button className="btn write" onClick={() => void useRecovered()}>Use the Kept Typing</button><button className="btn" onClick={() => void keepSaved()}>Keep the Saved Version</button></div>
        </div></div>
      )}
      {conflict && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="con-h"><div className="dialog">
          <h2 id="con-h">This {V().Scene} Was Changed in Another Window</h2>
          <p>Nothing has been overwritten. Choose what to keep.</p>
          <h3>The Other Window's Version</h3><blockquote className="tail">{conflict.theirs?.text?.slice(-500) || '(empty)'}</blockquote>
          <div className="row">
            <button className="btn write" onClick={() => void resolveConflict('both')}>Keep Both as Separate Scenes</button>
            <button className="btn" onClick={() => void resolveConflict('mine')}>Keep This Window's</button>
            <button className="btn" onClick={() => void resolveConflict('theirs')}>Keep the Other Window's</button>
          </div>
        </div></div>
      )}
    </div>
    {!quiet && (
      <div className="wordline">
        <span className="wordline-counts">{place ? pageLine(place) : `${words.toLocaleString()} words in this scene`}</span>
        <span className="wordline-row">
          {onNewChapter && <span className="wordline-new"><button className="btn link small" onClick={onNewChapter}>New {V().Chapter}</button> <span className="faint">Ctrl+Shift+Enter</span></span>}
          <span className="grow">{target ? `Today's goal: ${target.toLocaleString()} words.` : ''}</span>
          {!hush && <span className="faint">{chosen ? 'Ctrl+Shift+A adds the chosen words to the Story Brain' : 'Ctrl+Shift+L leaves a note for later'}</span>}
        </span>
      </div>
    )}
    </>
  );
}

function countWords(text: string): number {
  const m = withoutLater(text).match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return m ? m.length : 0;
}

/** Opened from the list of notes for later: select that note on the page. */
export function showLaterNote(sceneId: string, raw: string, nth: number) {
  try { sessionStorage.setItem('ns-later', JSON.stringify({ sceneId, raw, nth })); } catch { /* ignore */ }
}
function findLater(sceneId: string): boolean {
  let want: { sceneId: string; raw: string; nth: number } | null = null;
  try { want = JSON.parse(sessionStorage.getItem('ns-later') ?? 'null'); } catch { /* ignore */ }
  if (!want || want.sceneId !== sceneId) return false;
  try { sessionStorage.removeItem('ns-later'); } catch { /* ignore */ }
  return selectLaterNow(want.raw, want.nth);
}
/** Select a note on the open page: its nth appearance, since the same note can be left twice. */
export function selectLaterNow(raw: string, nth: number): boolean {
  const ed = currentEditor();
  if (!ed) return false;
  const text = textMap(ed).text;
  let at = -1;
  for (let i = 0; i <= nth; i++) { const next = text.indexOf(raw, at + 1); if (next < 0) break; at = next; }
  return at >= 0 && selectRange(at, at + raw.length);
}

/** The word under a position on the page, with where it starts and ends. Letters and apostrophes make a word. */
function wordAt(doc: any, pos: number): { text: string; from: number; to: number } | null {
  const $p = doc.resolve(pos);
  const block = $p.parent;
  if (!block.isTextblock) return null;
  const start = $p.start();
  const text: string = block.textBetween(0, block.content.size, undefined, '\ufffc');
  const off = pos - start;
  const isW = (c: string | undefined) => !!c && /[\p{L}'’]/u.test(c);
  let a = off, b = off;
  while (a > 0 && isW(text[a - 1])) a--;
  while (b < text.length && isW(text[b])) b++;
  const raw = text.slice(a, b);
  const trimmed = raw.replace(/^['’]+|['’]+$/g, '');
  if (trimmed.length < 2) return null;
  const lead = raw.indexOf(trimmed);
  return { text: trimmed, from: start + a + lead, to: start + a + lead + trimmed.length };
}
