// A record's page in the Story Brain: its fields in notebook pages, ink and pencil, competing possibilities,
// the decision history, connections, and the teaching beside each field. Developer Guide: "The Story Brain".
import { sceneTurnDeep, chargeOf, DEPTHS, turnSignature } from '../core/turn';
import { tagWord } from '../core/labels';
import { FieldTeach, GroupTeach, KindTeach } from './Teach';
import { slug } from './Help';
import { aiName } from '../core/io/chat-exports';
import { KIND_LABELS } from '../core/templates';
import { QUESTION_KINDS } from '../core/questionsets';
import { askAbout } from './askAbout';
import { HAS_AI, EDITION_ID } from '../edition';

// Mosaic & Ink's words (Yolanda, 2026-12-02): a tag named I've got it, and I'll think about it for pencil.
const MOSAIC = EDITION_ID === 'mosaic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { pagesFor, SPECIAL } from './recordPages';
import { api } from './api';
import { ValueSquare } from './ValueSquare';
import { MoodStrip } from './MoodBoard';
import type { Ctx } from './App';
import { statusWord, AUTHOR_STATUSES, ownedWord, valueText, when } from './status';
import { PageOffersList } from './PageOffers';
import { AlsoCalled } from './AlsoCalled';
import { RefText } from './RefText';
import { RELATION_INFO, RELATION_GROUPS, relationInfo, relationPhrase } from '../core/relations';
import { GROUP_PLAIN, groupHeading } from '../core/groupnames';

const TIMING = [['', 'Timing'], ['backstory', 'Before the Story'], ['story_start', 'True When the Story Opens'], ['in_story', 'Happens During the Story'], ['unknown', 'Timing Not Decided']] as const;
const PRIMARY_GROUPS = new Set(['Storyline', 'Set piece', 'The move', 'Motif', 'Time', 'Viewpoint', 'The scene', 'In this book', 'On the board', 'Role in the story', 'Weiland Arc', 'What it does', 'How it happens', 'The line', 'Where it goes', 'Clue', 'Place', 'Thinking it through', 'Notes', 'Where they stand']);

// One story element, with every field showing what is decided, what is being shaped, what is still open
// and what is only an example, side by side and never merged (R-A-023, R-A-034).
// How a group is titled on the page, where its stored name would not say what it is.
const GROUP_TITLES: Record<string, Record<string, { title: string; about: string }>> = {
  beat: { 'On the board': { title: "Save the Cat's Questions for This Beat", about: 'Save the Cat (Blake Snyder, Jessica Brody) asks these at this beat. They belong to the beat sheet, not the Board tab.' } },
};

/** `embedded`: shown inside Narrative Zoom, which already names the element and shows where it sits. */
export function ElementPage({ ctx, elementId, onOpen, onChanged, embedded, focusField, leadPages = [], subject }: { ctx: Ctx; elementId: string; onOpen: (id: string) => void; onChanged: () => void; embedded?: boolean; focusField?: string; leadPages?: { title: string; content: React.ReactNode; filled?: boolean }[]; subject?: string }) {
  const pageKey = `ns-rec-page:${elementId}:${leadPages.length}`;
  const [pageNo, setPageNoState] = useState<number | 'all'>(() => { try { const v = sessionStorage.getItem(pageKey); return v === 'all' ? 'all' : v ? Number(v) : 0; } catch { return 0; } });
  const setPageNo = (n: number | 'all') => { setPageNoState(n); try { sessionStorage.setItem(pageKey, String(n)); } catch { /* ignore */ } };
  const [focusDone, setFocusDone] = useState(false);
  const [page, setPage] = useState<any>(null);
  const [error, setError] = useState('');
  const [all, setAll] = useState<any[]>([]);
  const [origin, setOrigin] = useState<any>(null);
  const [showHistory, setShowHistory] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [newField, setNewField] = useState('');
  const [fieldScope, setFieldScope] = useState<'every' | 'this'>('this');
  const [fieldList, setFieldList] = useState(false);
  const [compare, setCompare] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [addingArc, setAddingArc] = useState(false);
  const [arcValue, setArcValue] = useState('');
  const [preset, setPreset] = useState('');

  const load = useCallback(() => api.get(`/api/elements/${elementId}/page`).then(setPage).catch((e) => setError(e.message)), [elementId]);
  useEffect(() => { void load(); api.get(`/api/projects/${ctx.projectId}/elements`).then(setAll).catch(() => {}); }, [load, ctx.projectId]);

  const el = page?.element;
  const elAttrs: Record<string, unknown> = (() => { try { return JSON.parse(String(el?.attrs_json ?? '{}')); } catch { return {}; } })();
  const patchAttrs = async (patch: Record<string, unknown>) => { try { await api.patch(`/api/elements/${elementId}`, { attrs: patch }); await load(); } catch (e) { setError((e as Error).message); } };
  const changeEnding = () => { setOpen((o) => ({ ...o, value_end: true })); setTimeout(() => document.getElementById('field-value_end')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };
  const groups = useMemo(() => {
    const g: Record<string, any[]> = {};
    for (const f of page?.fields ?? []) (g[f.def.group] ??= []).push(f);
    return g;
  }, [page]);

  async function act(p: Promise<unknown>) { try { await p; await load(); onChanged(); } catch (e) { setError((e as Error).message); } }
  const add = (elId: string, field: string, value: string, status: string, timing: string, multi: boolean, currentId?: string) =>
    act(api.post(`/api/elements/${elId}/statements`, { field, value: status === 'unanswered' && !value.trim() ? null : value, status, qualifiers: timing ? { timing } : undefined, supersedes: status === 'established' && !multi && currentId ? currentId : null }));

  if (!page) return <p className="muted">{error || 'Opening…'}</p>;

  const isChar = el.kind === 'character';
  const others = all.filter((x) => x.kind === 'character' && x.id !== el.id);
  const arcs = page.children.filter((c: any) => c.element.kind === 'arc');
  const kindWord = kindLabel(el.kind).toLowerCase();
  const notes = (
    <label className="field"><span>Notes</span>
      <textarea rows={3} defaultValue={el.body} onBlur={(e) => { if (e.target.value !== el.body) void act(api.patch(`/api/elements/${el.id}`, { body: e.target.value })); }} />
    </label>
  );
  const configured = !!ctx.project?.profile?.setup?.configured;
  /** A new arc starts from what it is about, then opens on its own page to be filled in. */
  async function addArc() {
    const value = arcValue.trim();
    try {
      const a = await api.post(`/api/projects/${ctx.projectId}/elements`, { kind: 'arc', title: `${el.title}: ${value || `arc ${arcs.length + 1}`}`, parentId: el.id });
      if (value) await api.post(`/api/elements/${a.id}/statements`, { field: 'arc_value', value, status: 'developing' });
      setAddingArc(false); setArcValue(''); onChanged(); onOpen(a.id);
    } catch (e) { setError((e as Error).message); }
  }

  // The groups of places to write, in order. What is already written comes first; the empty places follow.
  // On a character, the basics (role, identity) lead and the catch-all "Other facts" comes last.
  const FIRST = isChar ? ['Role in the story', 'Identity'] : [];
  const LAST = isChar ? ['Other facts'] : [];
  const ordered = Object.entries(groups).map(([g, fs], i) => ({ g, fs: fs as any[], i, filled: (fs as any[]).some(filledField) }))
    .sort((x, y) => Number(y.filled) - Number(x.filled) || x.i - y.i);
  const lead = FIRST.map((g) => ordered.find((x) => x.g === g)).filter(Boolean) as typeof ordered;
  const tail = LAST.map((g) => ordered.find((x) => x.g === g)).filter(Boolean) as typeof ordered;
  const middle = ordered.filter((x) => !FIRST.includes(x.g) && !LAST.includes(x.g));

  const renderGroup = ({ g: group, fs: fields }: { g: string; fs: any[] }) => {
    // On a page, a group is always open: the page itself is what keeps the record from being one long scroll.
    const shown = GROUP_TITLES[el.kind]?.[group];
    const title = shown ? shown.title : <GroupName group={group} />;
    return (
      <section key={group} id={secId(group)} className="section record-section">
        <h2>{title}</h2>
        {shown?.about && <p className="small muted group-about">{shown.about}</p>}
        {!shown?.about && <GroupTeach kind={el.kind} group={group} />}
        {fields.map((f: any) => (
          <FieldBlock key={f.def.field} ctx={ctx} elId={el.id} kind={el.kind} f={f} open={!!open[f.def.field]} setOpen={(v: boolean) => setOpen({ ...open, [f.def.field]: v })}
            showHistory={!!showHistory[f.def.field]} toggleHistory={() => setShowHistory({ ...showHistory, [f.def.field]: !showHistory[f.def.field] })}
            add={add} act={act} onOrigin={(sid: string) => void api.get(`/api/origin?statement=${sid}`).then((o) => setOrigin({ ...o, factDate: madeAtOf(sid) }))} />
        ))}
        {el.kind === 'scene_plan' && fields.some((f: any) => f.def.field === 'value_end') && <TurnTeach ctx={ctx} cardId={el.id} attrs={elAttrs} onAttrs={patchAttrs} onChangeEnding={changeEnding} value={(k) => { const v = page.fields.find((f: any) => f.def.field === k)?.view; const x = v?.current ?? v?.latest ?? v?.possibilities?.[0]; return typeof x?.value === 'string' ? x.value : ''; }} />}
      </section>
    );
  };
  const madeAtOf = (sid: string) => {
    for (const f of page.fields) for (const st of [...f.view.currentAll, ...f.view.possibilities, ...f.view.unanswered, ...f.view.illustrative, ...f.view.setAside, ...f.view.history]) if (st.id === sid) return st.made_at as string;
    return null;
  };

  // The record's pages: like a notebook, each page holds things that belong together.
  const groupOf: Record<string, { g: string; fs: any[]; filled: boolean }> = Object.fromEntries(ordered.map((x) => [x.g, x]));
  const interviews = page.children.filter((c: any) => c.element.kind === 'interview');
  const has = (item: string) => {
    if (!item.startsWith('@')) return !!groupOf[item];
    if (item === SPECIAL.interview) return QUESTION_KINDS.includes(el.kind);
    if (item === SPECIAL.arcs || item === SPECIAL.guardrails || item === SPECIAL.acrossTime) return isChar;
    return true;
  };
  const pages = [...leadPages.map((lp, i) => ({ title: lp.title, items: [`@lead:${i}`] })), ...pagesFor(el.kind, Object.keys(groups), has, kindLabel(el.kind))];
  const itemFilled = (item: string) => {
    if (item.startsWith('@lead:')) return !!leadPages[Number(item.slice(6))]?.filled;
    if (!item.startsWith('@')) return groupOf[item]?.filled ?? false;
    if (item === SPECIAL.arcs) return arcs.length > 0;
    if (item === SPECIAL.guardrails) return page.guardrails.length > 0;
    if (item === SPECIAL.interview) return interviews.length > 0;
    if (item === SPECIAL.connections) return page.links.length > 0;
    if (item === SPECIAL.notes) return !!el.body?.trim();
    return false;
  };
  const pageOfField = (field: string) => { const g = page.fields.find((f: any) => f.def.field === field)?.def.group; return g ? pages.findIndex((p) => p.items.includes(g)) : -1; };
  if (focusField && !focusDone) { const n = pageOfField(focusField); if (n >= 0 && n !== pageNo) { setFocusDone(true); setPageNo(n); } else if (!focusDone) setFocusDone(true); }
  const current = pageNo === 'all' ? 'all' : Math.min(pageNo, pages.length - 1);
  const between = el.kind === 'relationship' ? page.links.filter((l: any) => l.from_id === el.id && l.to_kind === 'character') : [];

  const renderItem = (item: string) => {
    if (item.startsWith('@lead:')) return leadPages[Number(item.slice(6))]?.content ?? null;
    if (!item.startsWith('@')) return groupOf[item] ? renderGroup(groupOf[item]!) : null;
    if (item === SPECIAL.arcs) return (<section className="section record-section" id="sec-arcs">
          <div className="row"><h2 className="grow">Arcs</h2>{!addingArc && <button className="btn small" onClick={() => setAddingArc(true)}>Add an Arc</button>}</div>
          {addingArc && (
            <form className="arc-new" onSubmit={(e) => { e.preventDefault(); void addArc(); }}>
              <label className="field"><span>What Part of Life Is This Arc About?</span>
                <input type="text" autoFocus value={arcValue} onChange={(e) => setArcValue(e.target.value)} placeholder="A value, such as trust, courage or belonging" />
              </label>
              <p className="small muted">An arc follows one value as it changes. A character can carry more than one. The arc opens on its own page, where you fill in its Ghost, Lie, Want and Need.</p>
              <div className="row"><button className="btn" type="submit">Add the Arc</button><button className="btn link" type="button" onClick={() => { setAddingArc(false); setArcValue(''); }}>Cancel</button></div>
            </form>
          )}
          {arcs.length === 0 && !addingArc && <p className="muted small">No arc yet. A character can carry more than one, each on a different value.</p>}
          {arcs.map((c: any) => <ArcChain key={c.element.id} ctx={ctx} arc={c} onOpen={onOpen} />)}
          {others.length > 0 && (
            <div className="row small" style={{ marginTop: '0.75rem' }}>
              <label className="row">Read the Lies as a pair with
                <select value={compare} onChange={(e) => setCompare(e.target.value)} style={{ width: 'auto' }}><option value="">Choose a Character</option>{others.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select>
              </label>
            </div>
          )}
          {compare && <PairedLies a={el.id} b={compare} />}
        </section>);
    if (item === SPECIAL.guardrails) return (<section className="section record-section" id="sec-guardrails">
          <h2>Guardrails</h2>
          <p className="muted small">What must stay true about this character. {HAS_AI ? 'The Sounding Board checks every suggestion against these.' : 'Check your pages against these when you revise.'}</p>
          <ul className="list">{page.guardrails.map((g: any) => <li key={g.id} className="row"><span className="grow st" data-s="established">{g.body || g.title}</span><button className="btn small" onClick={() => void act(api.del(`/api/elements/${g.id}`))}>Remove</button></li>)}</ul>
          <AddLine label="Add a Guardrail" onAdd={(t) => act(api.post(`/api/projects/${ctx.projectId}/elements`, { kind: 'guardrail', title: t.slice(0, 80), body: t, parentId: el.id }))} />
        </section>);
    if (item === SPECIAL.acrossTime) return <AcrossTime elId={el.id} tick={page} onOpen={onOpen} />;
    if (item === SPECIAL.interview) return <Interview ctx={ctx} el={el} items={interviews} act={act} />;
    if (item === SPECIAL.notes) return <div className="section record-section">{notes}</div>;
    if (item === SPECIAL.connections) return (<>
      {el.kind === 'line' && (
        <div className="section row small">
          <span className="grow muted">Keeping a line does not place it. To tie it to a scene, connect it with "appears in" and the scene card.</span>
          <button className="btn small" onClick={() => { setPreset('appears_in|forward'); document.getElementById('sec-connections')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Tie It to a Scene</button>
        </div>
      )}

      <Connections ctx={ctx} el={el} links={page.links} all={all} preset={preset} onOpen={onOpen} act={act} />
    </>);
    if (item === SPECIAL.ownFields) return (
      <section className="section record-section">
        <h3>Add Your Own Field</h3>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!newField.trim()) return;
          const req = fieldScope === 'this' ? api.post(`/api/elements/${el.id}/own-fields`, { label: newField, multi: fieldList }) : api.post(`/api/projects/${ctx.projectId}/fields`, { kind: el.kind, label: newField, multi: fieldList });
          void act(req).then(() => { setNewField(''); setFieldList(false); });
        }}>
          <div className="row">
            <input type="text" value={newField} onChange={(e) => setNewField(e.target.value)} placeholder="For example: Weather" aria-label="New Field Name" style={{ maxWidth: 320 }} />
            <button className="btn" type="submit">Add Field</button>
          </div>
          <div className="row small" role="group" aria-label="Where the Field Goes" style={{ marginTop: '0.5rem' }}>
            <label className="choice-pill"><input type="radio" name={`scope-${el.id}`} checked={fieldScope === 'this'} onChange={() => setFieldScope('this')} />Just This {kindWord}</label>
            <label className="choice-pill"><input type="radio" name={`scope-${el.id}`} checked={fieldScope === 'every'} onChange={() => setFieldScope('every')} />Every {kindWord}</label>
            <label className="row"><input type="checkbox" checked={fieldList} onChange={(e) => setFieldList(e.target.checked)} />A list, with several entries</label>
          </div>
        </form>
      </section>

    );
    return null;
  };

  return (
    <article className="record">
      {error && <div className="notice error" role="alert">{error}</div>}
      {!embedded && page.parent && <button className="btn link small" onClick={() => onOpen(page.parent.id)}>Back to {page.parent.title}</button>}
      {!embedded && (
        <div className="row" style={{ alignItems: 'baseline' }}>
          <input className="record-title grow" aria-label="Name" defaultValue={el.title} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== el.title) void act(api.patch(`/api/elements/${el.id}`, { title: e.target.value })); }} />
        </div>
      )}
      {!embedded && <MoodStrip ctx={ctx} elementId={el.id} />}
      {el.kind === 'storyline' && !embedded && <SquareOpener ctx={ctx} storylineId={el.id} onOpen={onOpen} />}
      {!embedded && el.kind !== 'scene_plan' && <RecordFace kind={el.kind} label={kindLabel(el.kind)} fields={page.fields} onGo={(f) => { setOpen({ ...open, [f]: true }); const n = pageOfField(f); if (n >= 0) setPageNo(n); window.setTimeout(() => document.getElementById(`field-${f}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80); }} />}
      {el.kind === 'scene_plan' && <CardFace ctx={ctx} cardId={el.id} onOpen={onOpen} attrs={elAttrs} onAttrs={patchAttrs} value={(k) => { const v = page.fields.find((f: any) => f.def.field === k)?.view; const x = v?.current ?? v?.latest ?? v?.possibilities?.[0]; return { text: typeof x?.value === 'string' ? x.value : '', decided: x?.status === 'established' }; }} />}
      {el.kind === 'hidden_move' && (
        <label className="row small record-between">Whose move is this?
          <select value={el.parent_id ?? ''} onChange={(e) => void act(api.patch(`/api/elements/${el.id}`, { parentId: e.target.value || null }))} style={{ width: 'auto' }}>
            <option value="">Not Chosen Yet</option>
            {all.filter((x: any) => x.kind === 'character').map((x: any) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
        </label>
      )}
      {el.kind === 'relationship' && (
        <p className="record-between">{between.length
          ? <>Between {between.map((l: any, i: number) => <span key={l.id}>{i > 0 ? (i === between.length - 1 ? ' and ' : ', ') : ''}<button className="btn link" onClick={() => onOpen(l.to_id)}>{l.to_title}</button></span>)}</>
          : <span className="muted small">Connect the people in it under Connections (relates to), and they are named here.</span>}</p>
      )}
      {el.kind === 'question' && (
        <div className="question-state" role="group" aria-label="Where This Question Stands">
          <span className="small muted">This question is</span>
          {[['open', 'Open'], ['answered', 'Answered'], ['not_relevant', 'No Longer Relevant']].map(([k, l]) => (
            <button key={k} className={'btn small' + (el.state === k ? '' : ' link')} aria-pressed={el.state === k} onClick={() => void act(api.patch(`/api/elements/${el.id}`, { state: k }))}>{l}</button>
          ))}
          <span className="small muted">Write the answer under Answer below. Marking it Decided moves the question to Answered.</span>
        </div>
      )}
      <div className="row small" style={{ marginBottom: '1rem' }}>
        <label className="row">{MOSAIC ? 'Tag' : 'Kept for You'}
          <select value={el.reserved ?? ''} onChange={(e) => void act(api.patch(`/api/elements/${el.id}`, { reserved: e.target.value || null }))} style={{ width: 'auto' }}>
            <option value="">{MOSAIC ? 'Not Tagged' : 'Not Marked'}</option>
            {[ownedWord(ctx.settings), ...(ctx.settings.reservedMarkers as string[])].map((m) => <option key={m} value={m}>{tagWord(m)}</option>)}
          </select>
        </label>
        {el.attrs?.born_in?.title && <span className="chip">Began on the page in &ldquo;{el.attrs.born_in.title}&rdquo;</span>}
        {el.attrs?.written_by && <span className="chip">Written by {el.attrs.written_by === 'assistant' ? aiName(el.attrs.written_by_name) : 'you'}, kept by you, placement open</span>}
        {el.attrs?.brought_from && <span className="chip">Brought from {el.attrs.brought_from.novel} on {new Date(el.attrs.brought_from.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>}
        {el.attrs?.suggested && <span className="chip">Suggested by {aiName(el.attrs.origin_name)}</span>}
        {HAS_AI && <button className="btn link small" onClick={() => void askAbout(ctx, { title: `About ${el.title}`, elementId: el.id }).catch((e) => setError(e.message))}>Ask About This</button>}
        {(el.attrs?.turn_id) && <button className="btn link small" onClick={() => void api.get(`/api/origin?element=${el.id}`).then(setOrigin)}>Where Did This Come From?</button>}
      </div>
      <div className="legend" aria-hidden="true">
        <span className="legend-name">Legend</span>
        <span className="st" data-s="established">{statusWord(ctx.settings, 'established')} (inked)</span>
        <span className="st" data-s="developing">{statusWord(ctx.settings, 'developing')} (pencil)</span>
        <span className="st" data-s="unanswered">{statusWord(ctx.settings, 'unanswered')} (a blank line)</span>
        <span className="st" data-s="illustrative">{statusWord(ctx.settings, 'illustrative')}, never canon</span>
        <span className="legend-slip">{statusWord(ctx.settings, 'proposed')} (a slip, tucked in)</span>
        <span className="st legend-aside" data-s="set_aside">{statusWord(ctx.settings, 'set_aside')} (faded, kept below)</span>
      </div>
      {page.pending.length > 0 && (
        <section className="section record-section" id="sec-suggestions">
          <h3>Suggestions Waiting for You</h3>
          <Suggestions ctx={ctx} items={page.pending} onDone={() => void load()} onAccepted={(f) => { const n = pageOfField(f); if (n >= 0) setPageNo(n); }} />
        </section>
      )}

      {isChar && <FillOneLine fields={page.fields} onPick={(f) => { setOpen({ ...open, [f]: true }); const n = pageOfField(f); if (n >= 0) setPageNo(n); }} />}

      {pages.length > 1 && (
        <nav className="record-pages" aria-label={`Pages of ${el.title}`}>
          <div role="tablist" aria-label="Pages">
            {pages.map((pg, i) => {
              const filled = pg.items.some(itemFilled);
              return (
                <button key={pg.title} role="tab" aria-selected={current === i} className="record-page-tab" data-filled={filled ? 'yes' : undefined} onClick={() => setPageNo(i)} title={filled ? 'Something is written on this page' : 'Nothing on this page yet'}>
                  <span className="record-page-no">{i + 1}</span>{pg.title}
                </button>
              );
            })}
            <button role="tab" aria-selected={current === 'all'} className="record-page-tab record-page-all" onClick={() => setPageNo('all')}>All Pages</button>
          </div>
        </nav>
      )}

      {pages.map((pg, i) => (current === 'all' || current === i) && (
        <div key={pg.title} className="record-page" role={pages.length > 1 ? 'tabpanel' : undefined} aria-label={pages.length > 1 ? `Page ${i + 1}: ${pg.title}` : undefined}>
          {pages.length > 1 && <p className="record-page-head"><span className="record-page-no">{i + 1}</span>{pg.title}{subject ? `: ${subject}` : ''}</p>}
          {i === leadPages.length && <KindTeach kind={el.kind} label={kindPlural(el.kind)} helpAnchor={slug(`${kindPlural(el.kind)}: every field`)} />}
          {isChar && i === leadPages.length && <AlsoCalled ctx={ctx} el={el} tick={page} />}
          {pg.items.map((item) => <div key={item}>{renderItem(item)}</div>)}
          {isChar && !configured && pg.title === 'Goals, Motives and Values' && (
            <p className="small muted section">More places to write come with the methods you choose in Novel setup, such as goal and motive (Ingermanson) or the wound and its fallout. <button className="btn link small" onClick={() => ctx.go('setup')}>Open Novel Setup</button></p>
          )}
          {pages.length > 1 && current !== 'all' && (
            <div className="row record-page-turn">
              {i > 0 && <button className="btn link small" onClick={() => setPageNo(i - 1)}>Page {i}: {pages[i - 1]!.title}</button>}
              <span className="grow" />
              {i < pages.length - 1 && <button className="btn link small" onClick={() => setPageNo(i + 1)}>Page {i + 2}: {pages[i + 1]!.title}</button>}
            </div>
          )}
        </div>
      ))}

      {el.kind === 'beat' ? (
        <div className="row small remove-beat" style={{ marginTop: '2.5rem' }}>
          <button className="btn small" onClick={() => { if (window.confirm(`Remove the beat "${el.title}" from this novel?\n\nYour notes on it go to Deleted, where you can restore them. Scene cards placed on it are kept and go back to "Not on a Beat Yet".`)) void api.del(`/api/elements/${el.id}`).then(onChanged); }}>Remove This Beat From the Novel</button>
          <span className="faint">Only if this book does not use it. Your scene cards stay.</span>
        </div>
      ) : (
        <div className="row" style={{ marginTop: '2rem' }}>
          <button className="btn small danger" onClick={() => { if (window.confirm(`Move "${el.title}" to Deleted? You can restore it from there.`)) void api.del(`/api/elements/${el.id}`).then(onChanged); }}>Delete</button>
        </div>
      )}



      {origin && <OriginDialog ctx={ctx} origin={origin} onClose={() => setOrigin(null)} />}
    </article>
  );
}

const filledField = (f: any) => !!(f.view.latest || f.view.unanswered.length || f.view.illustrative.length || f.view.currentAll.length);

function FieldBlock({ ctx, elId, kind, f, open, setOpen, showHistory, toggleHistory, add, act, onOrigin }: any) {
  const v = f.view, d = f.def;
  const [text, setText] = useState('');
  const [status, setStatus] = useState(v.current ? 'developing' : 'developing');
  const [timing, setTiming] = useState('');
  const current: any[] = d.multi ? v.currentAll : v.current ? [v.current] : [];
  const nothing = !current.length && !v.possibilities.length && !v.unanswered.length && !v.illustrative.length;
  const row = (st: any, kind: string) => (
    <div key={st.id} className="st fact" data-s={kind}>
      <div style={{ whiteSpace: 'pre-wrap' }}>{st.status === 'unanswered' && !valueText(st.value) ? <span className="muted">Still open: nothing written yet</span> : <RefText text={valueText(st.value)} projectId={ctx.projectId} />}</div>
      {/* The margin: what this is (its status, loud), where it came from, when, then what she can do with it. */}
      <div className="fact-margin">
        <span className="fact-line"><span className="fact-status" data-s={st.status}>{statusWord(ctx.settings, st.status)}</span><time className="fact-when" dateTime={st.made_at}>{when(st.made_at)}</time></span>
        {(st.speaker_kind === 'assistant' || st.speaker_kind === 'source' || st.qualifiers?.accepted_by) && (
          <span className="fact-source">{st.speaker_kind === 'assistant' ? `Suggested by ${aiName(st.speaker_name)}` : st.speaker_kind === 'source' ? `From ${st.speaker_name || 'a document'}` : ''}{st.qualifiers?.accepted_by ? `${st.speaker_kind === 'assistant' || st.speaker_kind === 'source' ? ', accepted by you' : 'Accepted by you'}` : ''}</span>
        )}
        {st.qualifiers?.timing && <span className="fact-source">{TIMING.find((t) => t[0] === st.qualifiers.timing)?.[1] ?? ''}</span>}
        <div className="fact-actions" role="group" aria-label="What You Can Do With This">
          {st.status === 'unanswered' && !valueText(st.value) && <button className="btn fact-act primary" onClick={() => setOpen(true)}>Write It</button>}
          {st.status !== 'established' && st.status !== 'illustrative' && !(st.status === 'unanswered' && !valueText(st.value)) && <button className="btn fact-act primary" onClick={() => void act(api.post(`/api/statements/${st.id}/status`, { status: 'established', replaceCurrent: !d.multi }))}>Decide This</button>}
          {st.status === 'established' && <button className="btn fact-act" onClick={() => void act(api.post(`/api/statements/${st.id}/status`, { status: 'developing' }))}>Not Decided After All</button>}
          {st.status !== 'set_aside' && <button className="btn fact-act" onClick={() => void act(api.post(`/api/statements/${st.id}/status`, { status: 'set_aside' }))}>Set Aside</button>}
          {(st.turn_id || st.excerpt_id || st.note) && <button className="btn fact-act" onClick={() => onOrigin(st.id)}>Where Did This Come From?</button>}
        </div>
      </div>
    </div>
  );
  return (
    <div className="field-block" id={`field-${d.field}`} style={{ marginBottom: '1rem' }}>
      <div className="row"><strong className="grow">{d.label}{d.private ? <span className="faint small"> (private, never exported)</span> : ''}{d.custom ? <span className="faint small"> ({d.own ? 'your field, here only' : 'your field'})</span> : ''}</strong>
        {d.custom && !d.own && d.id && <button className="btn link small faint" title="Takes this field off every record of this kind. Anything written in it stays in Story Trail and search." onClick={() => { if (window.confirm(`Remove your field "${d.label}" from every record of this kind?\n\nAnything already written in it stays in Story Trail and search.`)) void act(api.del(`/api/fields/${d.id}`)); }}>Remove Field</button>}
        <button className="btn link small" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Add'}</button></div>
      <FieldTeach kind={kind} field={d.field} hint={d.prompt} />
      {d.identity && nothing && <p className="muted small" style={{ margin: 0 }}>Not yet specified</p>}
      {current.map((st) => row(st, 'established'))}
      {v.possibilities.map((st: any) => row(st, st.status))}
      {v.unanswered.map((st: any) => row(st, 'unanswered'))}
      {v.illustrative.map((st: any) => row(st, 'illustrative'))}
      {(v.setAside.length > 0 || v.history.length > 0) && <button className="btn link small" onClick={toggleHistory}>{showHistory ? 'Hide' : 'Show'} earlier and set-aside versions ({v.setAside.length + v.history.length})</button>}
      {showHistory && [...v.setAside, ...v.history].map((st: any) => (
        <div key={st.id} className="small faint" style={{ marginLeft: '1rem', whiteSpace: 'pre-wrap' }}><span style={st.status === 'set_aside' ? { textDecoration: 'line-through 1px' } : undefined}>{valueText(st.value)}</span> ({st.superseded_by_id ? 'replaced' : statusWord(ctx.settings, st.status)}, {when(st.made_at)})
          {st.status === 'set_aside' && <button className="btn link small" onClick={() => void act(api.post(`/api/statements/${st.id}/status`, { status: 'developing' }))}>Bring Back</button>}
        </div>
      ))}
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); void add(elId, d.field, text, status, timing, !!d.multi, v.current?.id).then(() => { setText(''); setOpen(false); }); }} style={{ marginTop: '0.5rem' }}>
          <textarea rows={2} autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label={d.label} />
          {d.suggestions?.length > 0 && (
            <div className="suggest" role="group" aria-label={`Suggestions for ${d.label}`}>
              {d.suggestions.map((w: string) => <button key={w} type="button" className="chip" aria-pressed={text === w} onClick={() => setText(w)}>{w}</button>)}
              <span className="faint small">or your own words</span>
            </div>
          )}
          <div className="row small" style={{ marginTop: '0.4rem' }}>
            <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }} aria-label="Status">
              {AUTHOR_STATUSES.map((s) => <option key={s} value={s}>{statusWord(ctx.settings, s)}</option>)}
            </select>
            {(d.timed || d.group === 'Identity') && <select value={timing} onChange={(e) => setTiming(e.target.value)} style={{ width: 'auto' }} aria-label="Timing">{TIMING.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
            <button className="btn" type="submit" disabled={!text.trim() && status !== 'unanswered'}>Save</button>
            {status === 'established' && !d.multi && v.current && <span className="faint">The earlier decision stays in history.</span>}
            {status === 'developing' && <span className="faint">Sits beside any other possibilities.</span>}
          </div>
        </form>
      )}
    </div>
  );
}

function ArcChain({ ctx, arc, onOpen }: { ctx: Ctx; arc: any; onOpen: (id: string) => void }) {
  const get = (k: string) => arc.fields.find((f: any) => f.def.field === k)?.view;
  const show = (k: string) => {
    const v = get(k);
    if (!v) return null;
    if (v.current) return <div className="st" data-s="established"><RefText text={valueText(v.current.value)} projectId={ctx.projectId} /></div>;
    const opts = [...v.possibilities, ...v.unanswered];
    if (!opts.length) return <button className="blank-line" aria-label={`Write the ${k}`} title="Open the arc to write this" onClick={() => onOpen(arc.element.id)} />;
    return opts.map((o: any) => <div key={o.id} className="st" data-s={o.status}>{valueText(o.value) ? <><RefText text={valueText(o.value)} projectId={ctx.projectId} /> <span className="faint small">({statusWord(ctx.settings, o.status)})</span></> : statusWord(ctx.settings, o.status)}</div>);
  };
  const type = get('arc_type')?.current?.value ?? get('arc_type')?.latest?.value;
  const value = get('arc_value')?.current?.value ?? get('arc_value')?.latest?.value;
  const chain = [['ghost', 'Ghost'], ['lie', 'Lie'], ['want', 'Want'], ['need', 'Need']].filter(([k]) => get(k!));
  return (
    <div className="arc-sheet">
      <div className="row" style={{ alignItems: 'baseline' }}>
        <button className="arc-title grow" onClick={() => onOpen(arc.element.id)}>{arc.element.title}</button>
        <button className="btn small" onClick={() => onOpen(arc.element.id)} aria-label={`Open and change ${arc.element.title}`}>Open and Change</button>
      </div>
      <p className="small" style={{ margin: '0 0 0.75rem' }}>
        {type ? <span className="chip">{valueText(type)}</span> : <span className="muted">Arc type not set</span>}{' '}
        {value ? <span className="muted">About {valueText(value)}.</span> : <span className="muted">What it is about is not set.</span>}
      </p>
      {chain.length > 0 ? (
        <div className="cols" style={{ gap: '0.75rem 1.5rem' }}>
          {chain.map(([k, l], i) => (
            <div key={k}><div className="small muted">{i > 0 ? 'which leads to the ' : ''}{l}</div>{show(k!)}</div>
          ))}
        </div>
      ) : <p className="small muted">Open the arc to write where it starts, how it turns and who they are at the end. Weiland's Ghost, Lie, Want and Need come with Weiland in Novel setup.</p>}
    </div>
  );
}

// Her name-swap test: read two characters' Lies as a pair; if the names can swap and nothing changes,
// they are doubles, not foils (R-A-082).
function PairedLies({ a, b }: { a: string; b: string }) {
  const [pair, setPair] = useState<any[] | null>(null);
  const [swap, setSwap] = useState(false);
  useEffect(() => {
    Promise.all([a, b].map(async (id) => {
      const p = await api.get(`/api/elements/${id}/page`);
      const lies = p.children.filter((c: any) => c.element.kind === 'arc').flatMap((c: any) => {
        const v = c.fields.find((f: any) => f.def.field === 'lie')?.view;
        return v ? [...(v.current ? [v.current] : []), ...v.possibilities] : [];
      });
      return { name: p.element.title as string, lies };
    })).then(setPair).catch(() => setPair([]));
  }, [a, b]);
  if (!pair) return null;
  const [x, y] = pair as [any, any];
  const sub = (t: string, from: string, to: string) => t.split(from.split(' ')[0]!).join(to.split(' ')[0]!);
  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: '0.75rem 1rem', marginTop: '0.75rem' }}>
      <div className="row"><strong className="grow">The two Lies, read as a pair</strong><label className="row small" title="A reading test only. Nothing you wrote is changed."><input type="checkbox" checked={swap} onChange={(e) => setSwap(e.target.checked)} />Read With the Names Swapped</label></div>
      {[x, y].map((c, i) => {
        const other = i === 0 ? y : x;
        return (
          <div key={c.name} style={{ margin: '0.5rem 0' }}>
            <div className="small muted">{swap ? other.name : c.name}</div>
            {c.lies.length === 0 ? <div className="faint small">No Lie written yet.</div> : c.lies.map((l: any) => <div key={l.id} className="st" data-s={l.status} style={{ fontFamily: 'var(--prose)' }}>{swap ? sub(valueText(l.value), c.name, other.name) : valueText(l.value)}</div>)}
          </div>
        );
      })}
      <p className="faint small" style={{ marginTop: '0.5rem' }}>The swap is a reading test and changes nothing you wrote. If you can swap the names and nothing changes, they are doubles, not foils. A foil shows how different two people are; a double shows how alike.</p>
    </div>
  );
}

function FillOneLine({ fields, onPick }: { fields: any[]; onPick: (field: string) => void }) {
  const blocks = ['Physical', 'Personality', 'Environmental', 'Psychological'];
  const empty = fields.filter((f) => blocks.includes(f.def.group) && !f.view.latest && !f.view.unanswered.length);
  if (!empty.length) return null;
  return (
    <div className="section row small">
      <span className="grow muted">Low-energy day? One line counts.</span>
      <button className="btn small" onClick={() => { const f = empty[Math.floor(Math.random() * empty.length)]; onPick(f.def.field); setTimeout(() => document.querySelector<HTMLTextAreaElement>(`textarea[aria-label="${f.def.label}"]`)?.focus(), 50); }}>Fill In One Line</button>
    </div>
  );
}

function AddLine({ label, onAdd }: { label: string; onAdd: (text: string) => Promise<unknown> }) {
  const [t, setT] = useState('');
  return <form className="row" onSubmit={(e) => { e.preventDefault(); if (t.trim()) void onAdd(t.trim()).then(() => setT('')); }} style={{ marginTop: '0.5rem' }}><input type="text" value={t} onChange={(e) => setT(e.target.value)} aria-label={label} placeholder={label} /><button className="btn" type="submit">Add</button></form>;
}

export function Suggestions({ ctx, items: all, onDone, onAccepted }: { ctx: Ctx; items: any[]; onDone: () => void; onAccepted?: (field: string) => void }) {
  const [error, setError] = useState('');
  // What the Sounding Board found on her pages has its own buttons (Update the Plan, Add to Also Called, and so on).
  const fromPages = all.filter((p) => p.target?.from === 'pages');
  const items = all.filter((p) => p.target?.from !== 'pages');
  if (fromPages.length && !items.length) return <PageOffersList ctx={ctx} items={fromPages} onDone={onDone} flat />;
  async function go(p: Promise<unknown>, field?: string) { try { await p; onDone(); if (field) onAccepted?.(field); } catch (e) { setError((e as Error).message); } }
  return (
    <>
      {error && <div className="notice error">{error}</div>}
      {fromPages.length > 0 && <PageOffersList ctx={ctx} items={fromPages} onDone={onDone} flat />}
      <ul className="list">
        {items.map((p) => (
          <li key={p.id}>
            <div className="st" data-s="proposed" style={{ whiteSpace: 'pre-wrap' }}>{p.kind === 'statement' ? valueText(p.after?.value ?? p.after) : p.kind === 'element' ? `New ${p.after?.kind}: ${p.after?.title}` : `Connect: ${p.target.relation}`}</div>
            <div className="small faint">{statusWord(ctx.settings, 'proposed')}{p.target?.field ? `, for ${String(p.target.field).replace(/_/g, ' ')}` : ''}{p.rationale ? `. ${p.rationale}` : ''}{p.status === 'deferred' ? ' (you said not yet)' : ''}</div>
            <div className="row" style={{ marginTop: '0.3rem' }}>
              {p.kind === 'statement' && <button className="btn small" onClick={() => void go(api.post(`/api/proposals/${p.id}/accept`, { status: 'established' }), p.target?.field)}>Accept as {statusWord(ctx.settings, 'established')}</button>}
              <button className="btn small" onClick={() => void go(api.post(`/api/proposals/${p.id}/accept`, { status: 'developing' }), p.target?.field)}>{p.kind === 'statement' ? (MOSAIC ? "I'll Think About It" : `Accept as ${statusWord(ctx.settings, 'developing')}`) : 'Accept'}</button>
              {p.status !== 'deferred' && <button className="btn small" onClick={() => void go(api.post(`/api/proposals/${p.id}/decide`, { status: 'deferred' }))}>Not Yet</button>}
              <button className="btn small" onClick={() => void go(api.post(`/api/proposals/${p.id}/decide`, { status: 'rejected' }))}>No</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** A character across the book: their selves, and their age in every scene they are in. */
function AcrossTime({ elId, tick, onOpen }: { elId: string; tick: unknown; onOpen: (id: string) => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api.get(`/api/elements/${elId}/across-time`).then(setD).catch(() => setD(null)); }, [elId, tick]);
  if (!d || (!d.selves.length && d.born == null && d.fixedAge == null)) return null;
  const aged = d.scenes.filter((x: any) => x.age != null);
  return (
    <section className="section record-section" aria-label="Across Time">
      <h2>Across Time</h2>
      {d.selves.length > 0 && (
        <>
          <h3 className="small">The Same Person at Other Ages</h3>
          <ul className="list">{d.selves.map((x: any) => <li key={x.id}><button className="btn link" style={{ padding: 0 }} onClick={() => onOpen(x.id)}>{x.title}</button>{x.age != null ? `, ${x.age}` : ''}</li>)}</ul>
        </>
      )}
      {(d.born != null || d.fixedAge != null) && (
        aged.length ? (
          <>
            <h3 className="small">Age in Each Scene</h3>
            <ul className="list small">{aged.map((x: any) => <li key={x.sceneId}>{x.chapter}, {x.title}{x.year != null ? ` (${x.year})` : ''}: {x.age}</li>)}</ul>
          </>
        ) : <p className="small muted">{d.fixedAge != null ? `Always ${d.fixedAge}.` : 'Give scenes a year, and connect this character to them, to see their age in each.'}</p>
      )}
    </section>
  );
}

/** Interview a character: questions answered in their own voice, kept in pencil. */
function Interview({ ctx, el, items, act }: { ctx: Ctx; el: any; items: any[]; act: (p: Promise<unknown>) => Promise<unknown> }) {
  const [sets, setSets] = useState<any[]>([]);
  const [own, setOwn] = useState('');
  const isChar = el.kind === 'character';
  useEffect(() => { api.get(`/api/interview-sets?kind=${encodeURIComponent(el.kind)}`).then(setSets).catch(() => {}); }, [el.kind]);
  const latest = (it: any, k: string) => { const v = it.fields.find((f: any) => f.def.field === k)?.view; return v?.current ?? v?.latest ?? v?.possibilities?.[0] ?? null; };
  const save = (it: any, k: string, value: string) => {
    const cur = latest(it, k);
    if ((cur?.value ?? '') === value || (!cur && !value.trim())) return;
    void act(api.post(`/api/elements/${it.element.id}/statements`, { field: k, value: value.trim() || '(no answer)', status: 'developing', supersedes: cur?.id ?? null }));
  };
  const setOf = (it: any) => { try { return (JSON.parse(it.element.attrs_json || '{}').set as string) ?? ''; } catch { return ''; } };
  const bySet = (key: string) => items.filter((it) => setOf(it) === key);
  const groups = [...sets.map((x) => ({ key: x.key, name: x.name, about: x.about })), { key: '', name: 'Your Own Questions', about: '' }].filter((g) => bySet(g.key).length);
  return (
    <section className="section record-section" id="sec-interview" aria-label={isChar ? 'Interview' : 'Questions'}>
      <div className="row"><h2 className="grow">{isChar ? `Interview ${el.title}` : `Questions About ${el.title}`}</h2></div>
      {items.length === 0 && <p className="muted small">{isChar ? `Ask ${el.title} questions and answer in their own voice.` : `Optional questions that help you know ${el.title} better. Answer any, skip any.`} Answers stay in pencil.</p>}
      {groups.map((g) => (
        <div key={g.key} style={{ marginBottom: '1rem' }}>
          <h3 className="small">{g.name}</h3>
          {g.about && <p className="small muted">{g.about}</p>}
          {bySet(g.key).map((it) => (
            <div key={it.element.id} className="interview-q">
              <label className="field"><span>{it.element.title}</span>
                <textarea rows={2} defaultValue={String(latest(it, 'answer')?.value ?? '').replace(/^\(no answer\)$/, '')} onBlur={(e) => save(it, 'answer', e.target.value)} placeholder={isChar ? `As ${el.title}…` : 'Your answer…'} />
              </label>
            </div>
          ))}
        </div>
      ))}
      {sets.filter((x) => !bySet(x.key).length).map((x) => (
        <div key={x.key} className="interview-set">
          <button className="btn small" onClick={() => void act(api.post(`/api/elements/${el.id}/interview`, { set: x.key }))}>Add the Questions: {x.name}</button>
          <p className="small muted">{x.about}</p>
        </div>
      ))}
      <form className="row" style={{ marginTop: '0.5rem' }} onSubmit={(e) => { e.preventDefault(); if (own.trim()) void act(api.post(`/api/elements/${el.id}/interview`, { question: own })).then(() => setOwn('')); }}>
        <input type="text" value={own} onChange={(e) => setOwn(e.target.value)} placeholder="A question of your own"  aria-label={isChar ? 'Your Own Interview Question' : 'Your Own Question'} style={{ maxWidth: 360 }} />
        <button className="btn small" type="submit" disabled={!own.trim()}>Ask</button>
      </form>
    </section>
  );
}

function kindPlural(kind: string) { return KIND_LABELS[kind]?.plural ?? String(kind).replace(/^x_/, '').replace(/_/g, ' '); }

function kindLabel(kind: string) { return KIND_LABELS[kind]?.label ?? String(kind).replace(/^x_/, '').replace(/_/g, ' '); }
const secId = (group: string) => 'sec-' + group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const groupPlain = (group: string) => groupHeading(group);

/** A group heading: a plain name first, and the teacher it comes from in small type. */
function GroupName({ group }: { group: string }) {
  const g = GROUP_PLAIN[group];
  return g ? <>{g.name} <span className="group-from">({g.from})</span></> : <>{groupHeading(group)}</>;
}

// Connections, read the right way round on this page and gathered by what they say, so fifteen
// "appears in" rows become one line with fifteen names. Every connection word is explained where it is chosen.
function Connections({ ctx, el, links, all, preset, onOpen, act }: { ctx: Ctx; el: any; links: any[]; all: any[]; preset: string; onOpen: (id: string) => void; act: (p: Promise<unknown>) => Promise<unknown> }) {
  const grouped: { key: string; heading: string; rows: { l: any; other: { id: string; title: string; kind: string } }[] }[] = [];
  for (const l of links) {
    const fwd = l.from_id === el.id;
    const other = fwd ? { id: l.to_id, title: l.to_title, kind: l.to_kind } : { id: l.from_id, title: l.from_title, kind: l.from_kind };
    const info = relationInfo(l.relation);
    let key = `${l.relation}|${fwd ? 'f' : 'b'}`;
    let heading = `${el.title} ${(fwd ? info.forward : info.back).replace('{x}', '…')}`;
    if (l.relation === 'relates_to' && !fwd && l.from_kind === 'relationship') { key = 'in-relationship'; heading = `${el.title} is in these relationships`; }
    if (l.relation === 'relates_to' && fwd && el.kind === 'relationship' && l.to_kind === 'character') { key = 'between'; heading = 'The People in It'; }
    let g = grouped.find((x) => x.key === key);
    if (!g) { g = { key, heading, rows: [] }; grouped.push(g); }
    g.rows.push({ l, other });
  }
  const anyInferred = links.some((l) => l.strength === 'inferred');
  return (
    <section className="section record-section" id="sec-connections">
      <h2>Connections</h2>
      <p className="small muted">How this {kindLabel(el.kind).toLowerCase()} ties to the rest of the story. Each heading reads from here outward.</p>
      {anyInferred && <p className="small muted"><span className="chip">inferred</span> means the program worked the connection out from your planning (for example, a character named in a scene's plan) rather than you drawing it. Point at it to see why. Remove any that are wrong.</p>}
      {grouped.length === 0 && <p className="small muted">None yet.</p>}
      {grouped.map((g) => (
        <div key={g.key} className="conn-group">
          <h3 className="conn-verb">{g.heading}</h3>
          <ul className="list conn-list">
            {g.rows.map(({ l, other }) => (
              <li key={l.id} className="row">
                <button className="btn link grow" style={{ textAlign: 'left' }} onClick={() => onOpen(other.id)}>{other.title} <span className="faint small">{kindLabel(other.kind).toLowerCase()}</span></button>
                {l.strength === 'inferred' && <span className="chip" title={l.note || 'Worked out by the program, not drawn by you.'}>inferred</span>}
                <button className="btn small" onClick={() => void act(api.del(`/api/links/${l.id}`))}>Remove</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <LinkForm el={el} all={all.filter((x) => x.id !== el.id)} preset={preset} onLink={(toId, relation, back) => act(api.post(`/api/projects/${ctx.projectId}/links`, back ? { fromId: toId, toId: el.id, relation } : { fromId: el.id, toId, relation }))} />
    </section>
  );
}

function LinkForm({ el, all, preset, onLink }: { el: any; all: any[]; preset: string; onLink: (toId: string, relation: string, back: boolean) => Promise<unknown> }) {
  const [to, setTo] = useState('');
  const [choice, setChoice] = useState(preset || 'relates_to|forward');
  useEffect(() => { if (preset) setChoice(preset); }, [preset]);
  const [rel, dir] = choice.split('|') as [string, 'forward' | 'back'];
  const info = relationInfo(rel);
  const target = all.find((x) => x.id === to);
  // Targets gathered under their kind, in name order.
  const byKind = new Map<string, any[]>();
  for (const x of [...all].sort((a, b) => String(a.title).localeCompare(String(b.title)))) {
    const k = KIND_LABELS[x.kind]?.plural ?? kindLabel(x.kind);
    byKind.set(k, [...(byKind.get(k) ?? []), x]);
  }
  return (
    <form className="link-form" onSubmit={(e) => { e.preventDefault(); if (to) void onLink(to, rel, dir === 'back').then(() => setTo('')); }}>
      <h3 className="small">Make a Connection</h3>
      <div className="row">
        <span className="link-from">{el.title}</span>
        <select value={choice} onChange={(e) => setChoice(e.target.value)} style={{ width: 'auto', maxWidth: 280 }} aria-label="Relationship">
          {RELATION_GROUPS.map((grp) => (
            <optgroup key={grp} label={grp}>
              {RELATION_INFO.filter((r) => r.group === grp).flatMap((r) => [
                <option key={`${r.key}|forward`} value={`${r.key}|forward`}>{r.forward}</option>,
                ...(r.back !== r.forward ? [<option key={`${r.key}|back`} value={`${r.key}|back`}>{r.back.replace('{x}', '…')}</option>] : []),
              ])}
            </optgroup>
          ))}
        </select>
        <select value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 320 }} aria-label="Connect To">
          <option value="">Choose…</option>
          {[...byKind.entries()].map(([k, xs]) => <optgroup key={k} label={k}>{xs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>)}
        </select>
        <button className="btn" type="submit" disabled={!to}>Connect</button>
      </div>
      <p className="small link-reads"><span className="muted">Reads:</span> <strong>{el.title} {relationPhrase(rel, dir, target ? target.title : '…')}</strong>{info.about ? <><br /><span className="muted">{info.about}</span></> : null}</p>
    </form>
  );
}

const ORIGIN_STATUS: Record<string, string> = { established: 'established', decided: 'established', developing: 'developing', open: 'unanswered', 'still open': 'unanswered', proposed: 'proposed', suggestion: 'proposed', illustrative: 'illustrative', example: 'illustrative', 'set aside': 'set_aside' };
const ORIGIN_KEYS: Record<string, string> = { Field: 'About', Value: 'What It Says', Status: 'Status in Your Planning', Sources: 'Where Your Planning Got It', History: 'How It Changed', Statement: 'What It Says', Question: 'The Question', Rule: 'The Rule' };

/** Where a fact came from, in readable words: the document and row, the passage itself, and the conversation. */
function OriginDialog({ ctx, origin, onClose }: { ctx: Ctx; origin: any; onClose: () => void }) {
  const doc = origin.document;
  const text: string = doc?.text ?? '';
  const lines = text.split('\n').map((l) => l.match(/^([A-Z][A-Za-z ]{1,30}): (.*)$/)).filter(Boolean) as RegExpMatchArray[];
  const structured = lines.length >= 2 && lines.length === text.split('\n').filter((l) => l.trim()).length;
  // The original passages a row points to: paragraphs of her Story Bible.
  const [passages, setPassages] = useState<any[]>([]);
  useEffect(() => {
    const src = (lines.find((m) => m[1] === 'Sources')?.[2] ?? '') + ' ' + (origin.note ?? '');
    const codes = new Set<string>();
    for (const m of src.matchAll(/\bSB (L\d+(?:[-–]\d+)?(?:, L\d+(?:[-–]\d+)?)*)/g)) for (const x of m[1]!.matchAll(/L(\d+)/g)) codes.add(`SB L${x[1]}`);
    if (!codes.size) return;
    api.get(`/api/projects/${ctx.projectId}/refs?codes=${encodeURIComponent([...codes].slice(0, 6).join('|'))}`).then((r: any[]) => setPassages(r.filter((x) => x.text))).catch(() => {});
  }, [origin]);
  const status = (v: string) => { const k = ORIGIN_STATUS[v.trim().toLowerCase()]; return k ? statusWord(ctx.settings, k) : v; };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="org-h" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dialog">
        <h2 id="org-h">Where This Came From</h2>
        {origin.none ? <p>This was entered directly, not from a conversation or a document.</p> : (
          <div style={{ maxHeight: '65vh', overflow: 'auto' }}>
            {doc && (
              <>
                <p className="small">From <strong>{doc.name}</strong>{doc.locator ? <>, <RefText text={String(doc.locator)} projectId={ctx.projectId} /></> : ''}</p>
                {(doc.madeAt || origin.factDate) && (
                  <p className="small muted">
                    {origin.factDate ? `The fact is dated ${when(origin.factDate)}, when it was settled in your planning. ` : ''}
                    {doc.madeAt ? `The document that carried it in is dated ${when(doc.madeAt)}.` : ''}
                  </p>
                )}
                {text && (structured ? (
                  <dl className="origin-rows">
                    {lines.map((m, i) => (
                      <div key={i}><dt>{ORIGIN_KEYS[m[1]!] ?? m[1]}</dt><dd>{m[1] === 'Status' ? status(m[2]!) : <RefText text={m[2]!} projectId={ctx.projectId} />}</dd></div>
                    ))}
                  </dl>
                ) : <blockquote className="tail" style={{ whiteSpace: 'pre-wrap' }}><RefText text={text} projectId={ctx.projectId} /></blockquote>)}
                {passages.length > 0 && (
                  <>
                    <h3 className="small">The Original Passage{passages.length === 1 ? '' : 's'}</h3>
                    {passages.map((p) => (
                      <div key={p.code} className="origin-passage">
                        <p className="small muted">{p.what}{p.locator ? `, under ${String(p.locator).replace(/, paragraph \d+$/, '')}` : ''}</p>
                        <blockquote className="tail" style={{ whiteSpace: 'pre-wrap' }}>{p.text}</blockquote>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
            {origin.note && !doc && <p className="small" style={{ whiteSpace: 'pre-wrap' }}><RefText text={origin.note} projectId={ctx.projectId} /></p>}
            {origin.hasTurn !== false && origin.conversationTitle && (
              <>
                <h3 className="small">In the Conversation</h3>
                <p className="small muted">{origin.conversationTitle}, message {origin.position}, {origin.speaker} ({origin.speakerKind === 'assistant' ? (aiName(origin.speaker) === 'the Sounding Board' ? 'the Sounding Board' : 'an AI') : origin.speakerKind === 'author' ? 'you' : 'a source'}), {when(origin.saidAt)}</p>
                <blockquote className="tail" style={{ whiteSpace: 'pre-wrap' }}>{origin.text}</blockquote>
              </>
            )}
            <p className="small faint">Numbers such as CK-003 or SB L60 are references from your planning documents. Click one to see what it points to.</p>
          </div>
        )}
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

/** A teaching moment, offered on the scene card and never while she drafts: when the Opening Value and the
 *  Ending Value keep the same sign, it reads the depth she chose for each (McKee's value ladder) and says
 *  whether the scene went deeper, climbed, or held still. A question, never a verdict, and the choice is hers:
 *  change the Ending Value, or keep the turn as it is (folded to one line until a value or depth changes). */
function TurnTeach({ ctx, cardId, value, attrs, onAttrs, onChangeEnding }: { ctx: Ctx; cardId: string; value: (field: string) => string; attrs: Record<string, unknown>; onAttrs: (p: Record<string, unknown>) => Promise<void>; onChangeEnding: () => void }) {
  const start = value('value_start'), end = value('value_end'), stake = value('stake');
  const [asked, setAsked] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const turn = sceneTurnDeep(start, end, attrs.depth_start, attrs.depth_end);
  if (!turn || turn === 'turns') return null;
  const sig = turnSignature(start, end, attrs.depth_start, attrs.depth_end);
  const folded = attrs.turn_kept === sig;
  async function ask() {
    setBusy(true); setError('');
    try { setAsked((await api.post(`/api/elements/${cardId}/what-if`, {})).questions); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function keep(q: string) { try { await api.post(`/api/projects/${ctx.projectId}/elements`, { kind: 'question', title: q }); setKept((k) => new Set(k).add(q)); } catch (e) { setError((e as Error).message); } }
  const stakeWords = stake ? stake.replace(/[.!?]+$/, '').replace(/^(The|A|An|Her|His|Their|Its|My|Our|Your|Whether|What|Who|How)\b/, (w) => w.toLowerCase()) : 'the stake';
  const ds = String(attrs.depth_start ?? ''), de = String(attrs.depth_end ?? '');
  const pen = turn === 'deeper' ? `${ds} to ${de}. Same side, and further down.`
    : turn === 'climbing' ? `${ds} to ${de}. Still a minus, but climbing.`
    : turn === 'unset' ? 'Both values are minus. How deep does each one stand?'
    : `What if ${stakeWords} stood somewhere new by the end?`;
  const explain = turn === 'deeper' ? <>Both values are minus, so the sign did not change, but the depth did: this scene goes from <strong>{ds}</strong> to <strong>{de}</strong>. That is a turn. If the story needs it to go further here, the deeper corners are still open.</>
    : turn === 'climbing' ? <>Both values are minus, but this scene climbs from <strong>{ds}</strong> back toward <strong>{de}</strong>. That is a turn too: things are still bad, and less bad than they were.</>
    : turn === 'unset' ? <>Choose a depth under each value at the top of the card, and it can tell whether this scene went deeper or held still. Or leave them empty: the + and - work as they always have.</>
    : <>This scene opens at <strong>{start}</strong> and ends at <strong>{end}</strong>{ds && de ? <>, and both stand at <strong>{ds}</strong></> : null}. Robert McKee teaches that a scene turns when the value at stake changes: its charge, or how deep it goes. A scene that ends where it began can still be doing real work, such as a breath before a storm. If you want it to turn, ask what your viewpoint character loses or gains here.</>;
  const keepLabel = turn === 'deeper' || turn === 'climbing' ? 'Keep This Turn' : turn === 'unset' ? 'Not Now' : 'It Holds Still on Purpose';
  if (folded) return (
    <p className="small muted turn-kept">{turn === 'deeper' || turn === 'climbing' ? 'You kept this turn as it is.' : 'You chose to let this scene hold still.'} <button className="btn link small" onClick={() => void onAttrs({ turn_kept: null })}>Show the Note Again</button></p>
  );
  return (
    <aside className="turn-teach" aria-label="A Thought About This Scene's Turn">
      <p className="turn-teach-q">{pen}</p>
      <p className="small">{explain}</p>
      <div className="row turn-teach-do">
        {turn === 'unset'
          ? <button className="btn write small" onClick={() => { const el = document.getElementById('depth-start'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); (el as HTMLSelectElement | null)?.focus(); }}>Choose the Depths</button>
          : <button className="btn write small" onClick={onChangeEnding}>Change the Ending Value</button>}
        <button className="btn small" onClick={() => void onAttrs({ turn_kept: sig })}>{keepLabel}</button>
      </div>
      {HAS_AI && turn !== 'deeper' && turn !== 'climbing' && !asked && <button className="btn link small" disabled={busy} onClick={() => void ask()}>{busy ? 'Asking…' : 'Ask the Sounding Board What If'}</button>}
      {asked && (asked.length === 0 ? <p className="small muted">The Sounding Board has no questions for this card yet. Fill in what the scene must do and its conflict, and ask again.</p> : (
        <ul className="list turn-whatifs" aria-label="What If, From the Sounding Board">
          {asked.map((q) => <li key={q}>{q} {kept.has(q) ? <span className="faint small">Kept.</span> : <button className="btn link small" onClick={() => void keep(q)}>Keep This Question</button>}</li>)}
        </ul>
      ))}
      {error && <p className="small notice error" role="alert">{error}</p>}
    </aside>
  );
}

/** A scene card's face: the scene at a glance, like a real index card. Its job, whose goal, what stands in the
 *  way, what is at stake and how it turns, with the idea it grew from and where it lives in the book. */
/** The beat a card sits on, chosen from any method, even one the book does not use. */
function BeatChoice({ ctx, cardId, beat, onChange }: { ctx: Ctx; cardId: string; beat: { name: string; template: string; key: string; method: string } | null; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { if (open && !choices) api.get(`/api/projects/${ctx.projectId}/beat-choices`).then(setChoices).catch((e) => setError(e.message)); }, [open, choices, ctx.projectId]);
  async function pick(v: string) {
    setError('');
    const [template, key] = v ? v.split('|') : [undefined, undefined];
    try { await api.put(`/api/elements/${cardId}/beat`, template ? { template, key } : {}); setOpen(false); onChange(); } catch (e) { setError((e as Error).message); }
  }
  return (
    <div className="face-beat">
      <span className="tl">Beat</span>
      {beat ? <span className="face-beat-name">{beat.name} <span className="faint small">({beat.method})</span></span> : <span className="empty">Not on a beat yet</span>}
      <button className="btn link small" aria-expanded={open} onClick={() => setOpen(!open)}>{beat ? 'Change the Beat' : 'Choose a Beat'}</button>
      {open && (
        <label className="face-beat-pick small">Put this scene on
          <select aria-label="Beat" value={beat ? `${beat.template}|${beat.key}` : ''} onChange={(e) => void pick(e.target.value)} disabled={!choices}>
            <option value="">Not on a beat yet</option>
            {(choices?.methods ?? []).map((m: any) => (
              <optgroup key={m.template} label={`${m.name}${m.isSpine ? ' (your plan)' : m.inBook ? ' (in this book)' : ''}`}>
                {m.beats.map((b: any) => <option key={b.key} value={`${m.template}|${b.key}`}>{b.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}
      {error && <span className="small notice error" role="alert">{error}</span>}
    </div>
  );
}

function CardFace({ ctx, cardId, onOpen, value, attrs, onAttrs }: { ctx: Ctx; cardId: string; onOpen: (id: string) => void; value: (field: string) => { text: string; decided: boolean }; attrs: Record<string, unknown>; onAttrs: (p: Record<string, unknown>) => Promise<void> }) {
  const [place, setPlace] = useState<any>(null);
  const loadPlace = () => api.get(`/api/elements/${cardId}/card-place`).then(setPlace).catch(() => setPlace(null));
  useEffect(() => { void loadPlace(); }, [cardId]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = (label: string, field: string) => { const v = value(field); return (
    <div className="face-row"><dt>{label}</dt><dd className={v.text ? (v.decided ? 'decided' : 'pencil') : 'empty'}>{v.text || 'Not written yet'}</dd></div>); };
  const start = value('value_start').text, end = value('value_end').text, stake = value('stake').text;
  const charge = (t: string) => { const c = chargeOf(t); return c ? <span className={c === '+' ? 'plus' : 'minus'} aria-label={c === '+' ? 'plus' : 'minus'}>{c === '+' ? '+' : '\u2212'}</span> : null; };
  const words = (t: string) => t.replace(/\s*[,;:]?\s*\(?\s*([+\-\u2212\u2013]|plus|minus|positive|negative)\s*\)?\s*$/i, '');
  // How deep each value stands, on McKee's ladder. Never required; it lets the card tell a deeper scene from a still one.
  const depthPick = (which: 'start' | 'end') => (
    <label className="face-depth">How Deep
      <select id={`depth-${which}`} value={String(attrs[`depth_${which}`] ?? '')} onChange={(e) => void onAttrs({ [`depth_${which}`]: e.target.value || null })}>
        <option value="">Not chosen</option>
        {DEPTHS.map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
    </label>
  );
  return (
    <section className="card-face" aria-label="The Scene at a Glance">
      <p className="face-ladder">
        {place?.idea && <>Grew from the idea <button className="btn link small" onClick={() => onOpen(place.idea.id)}>{place.idea.title}</button>. </>}
        {place?.scene ? <>Written in {place.scene.chapter}, as <button className="btn link small" onClick={() => ctx.openScene(place.scene.id)}>{place.scene.title}</button>.</>
          : place?.beat ? <>Not written yet.</>
          : <>Not placed in the book yet. <button className="btn link small" onClick={() => ctx.go('zoom')}>Give It a Place</button></>}
      </p>
      <BeatChoice ctx={ctx} cardId={cardId} beat={place?.beat ?? null} onChange={() => void loadPlace()} />
      <dl className="face-grid">
        {row('What This Scene Must Do', 'purpose')}
        {row("The Viewpoint Character's Objective", 'objective')}
        {row('The Conflict', 'conflict')}
        {row('Where', 'location')}
      </dl>
      <div className="face-stake"><span className="sh">What's at Stake in This Scene</span><span className={stake ? 'sv' : 'sv empty'}>{stake || 'Not written yet'}</span></div>
      <div className="face-turn">
        <div><span className="tl">Opening Value</span><span className="tv">{start ? <>{words(start)} {charge(start)}</> : <span className="empty">Not written yet</span>}</span>{start && depthPick('start')}</div>
        <span className="arrow" aria-hidden="true" />
        <div><span className="tl">Ending Value</span><span className="tv">{end ? <>{words(end)} {charge(end)}</> : <span className="empty">Not written yet</span>}</span>{end && depthPick('end')}</div>
      </div>
    </section>
  );
}

// The record at a glance: a card face like the scene card's, with the few things that matter most for its kind.
// Each line opens the page and field where the detail lives. Ink is decided, pencil is still being thought about.
const FACES: Record<string, string[]> = {
  character: ['role', 'goal', 'conflict', 'wound_event'],
  location: ['description', 'atmosphere', 'who_is_here', 'season'],
  storyline: ['letter', 'values', 'state', 'promises'],
  storyworld: ['logline', 'controlling_idea', 'era', 'atmosphere_now'],
  relationship: [], arc: [], event: [], clue: [], object: [], culture: [], faction: [], belief: [], era: [], magic: [], set_piece: [], motif: [], being: [], language: [],
};
function RecordFace({ kind, label, fields, onGo }: { kind: string; label: string; fields: any[]; onGo: (field: string) => void }) {
  if (!(kind in FACES) && !kind.startsWith('x_')) return null;
  const read = (f: any) => { const v = f.view; const x = v?.current ?? v?.latest ?? v?.possibilities?.[0]; const t = typeof x?.value === 'string' ? x.value : x?.value != null ? String(x.value) : ''; return { text: t, decided: x?.status === 'established' }; };
  // The face's own fields first, where this novel shows them; then whatever this record already holds.
  const pick: any[] = (FACES[kind] ?? []).map((k) => fields.find((f: any) => f.def.field === k)).filter(Boolean);
  for (const f of fields) { if (pick.length >= 4) break; if (!pick.includes(f) && read(f).text) pick.push(f); }
  for (const f of fields) { if (pick.length >= 4) break; if (!pick.includes(f)) pick.push(f); }
  if (pick.length < 2) return null;
  return (
    <section className="card-face record-face" aria-label={`The ${label} at a Glance`}>
      <p className="face-ladder">{label}, at a glance. Click a line to open it.</p>
      <dl className="face-grid">
        {pick.map((f: any) => { const v = read(f); return (
          <div key={f.def.field} className="face-row"><dt>{f.def.label}</dt>
            <dd className={v.text ? (v.decided ? 'decided' : 'pencil') : 'empty'}><button type="button" className="face-go" onClick={() => onGo(f.def.field)}>{v.text || 'Not written yet'}</button></dd></div>); })}
      </dl>
    </section>
  );
}

/** On a storyline's record: open its Value Square. */
function SquareOpener({ ctx, storylineId, onOpen }: { ctx: Ctx; storylineId: string; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="section row small record-between">
      <span className="grow muted">The Value Square shows this storyline's scenes at the four corners of its value, from its best to its darkest form.</span>
      <button className="btn small" onClick={() => setOpen(true)}>Open the Value Square</button>
      {open && <ValueSquare ctx={ctx} storylineId={storylineId} onClose={() => setOpen(false)} onOpenCard={onOpen} />}
    </div>
  );
}
