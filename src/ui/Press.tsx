import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { Pages } from './Pages';
import { V } from './vocab';
import { CHAPTER_FIELDS, ISSUE_FIELDS, PIECE_FIELDS, SHAPES, MEDIA_FIELDS, THINK_FIELDS, THESIS_TESTS, STAGES, KIND_WRITING, DRIVES, DRIVE_FIELDS, PURPOSE_NAMES, kindWriting, TECHNIQUES, BUILD_STEPS, LADDER, READER_FIRST, CRAFT_MOVES, type Drive, type Teaching } from './pressTeach';

// Nonfiction and publications: the article card beside a piece, the chapter card beside a nonfiction chapter,
// the Editorial Calendar, The Back of the Book, and the book proposal. Everything saves when you click away.

const PIECE_STATUS: [string, string][] = [['idea', 'Idea'], ['pitched', 'Pitched'], ['assigned', 'Assigned'], ['drafted', 'Drafted'], ['edited', 'Edited'], ['fact_checked', 'Fact-Checked'], ['ready', 'Ready'], ['published', 'Published']];
const ISSUE_STATUS: [string, string][] = [['planning', 'Planning'], ['in_progress', 'In Progress'], ['ready', 'Ready'], ['sent', 'Sent']];
const uid = () => Math.random().toString(36).slice(2, 10);
const fmtDate = (d: string) => { if (!d) return ''; const x = new Date(`${d}T12:00:00`); return isNaN(x.getTime()) ? d : x.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };

/** How to write it: the move, why it works, the common mistake and an example, folded until asked for. */
export function TeachFold({ t }: { t: Teaching }) {
  return (
    <details className="press-teach">
      <summary>How to Write It</summary>
      <p>{t.what}</p>
      <p><strong>Why it works.</strong> {t.why}</p>
      <p><strong>The common mistake.</strong> {t.mistake}</p>
      <p className="press-eg"><strong>Example.</strong> {t.example}</p>
    </details>
  );
}

/** A text field that saves when you click away. */
function Field({ label, value, onSave, area, t, placeholder, type = 'text' }: { label: string; value: string; onSave: (v: string) => void; area?: boolean; t?: Teaching; placeholder?: string; type?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const done = () => { if (v !== value) onSave(v); };
  return (
    <div className="field press-field">
      <label><span>{label}</span>
        {area ? <textarea rows={3} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={done} />
          : <input type={type} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={done} />}
      </label>
      {t && <TeachFold t={t} />}
    </div>
  );
}

/** Rows of a list, each with its own small fields; add, edit, remove. */
function Rows<T extends { id: string }>({ label, rows, blank, cols, onSave, addLabel, empty }: { label: string; rows: T[]; blank: () => T; cols: { key: keyof T; label: string; kind?: 'area' | 'check' | 'select' | 'date'; options?: [string, string][] }[]; onSave: (rows: T[]) => void; addLabel: string; empty: string }) {
  const set = (i: number, k: keyof T, v: unknown) => onSave(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <section className="press-rows" aria-label={label}>
      {rows.length === 0 && <p className="small muted">{empty}</p>}
      {rows.map((r, i) => (
        <div key={r.id} className="press-row">
          {cols.map((c) => c.kind === 'check'
            ? <label key={String(c.key)} className="row small"><input type="checkbox" checked={!!r[c.key]} onChange={(e) => set(i, c.key, e.target.checked)} />{c.label}</label>
            : c.kind === 'select'
              ? <label key={String(c.key)} className="field"><span>{c.label}</span><select value={String(r[c.key] ?? '')} onChange={(e) => set(i, c.key, e.target.value)}>{c.options!.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              : <Field key={String(c.key)} label={c.label} value={String(r[c.key] ?? '')} area={c.kind === 'area'} type={c.kind === 'date' ? 'date' : 'text'} onSave={(v) => set(i, c.key, v)} />)}
          <button className="btn link small" onClick={() => onSave(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <button className="btn small" onClick={() => onSave([...rows, blank()])}>{addLabel}</button>
    </section>
  );
}

// ---------------------------------------------------------------- the article card, beside a piece

export function ArticlePanel({ ctx, sceneId, chapterId, words, onOpenScene, onRenamed }: { ctx: Ctx; sceneId: string; chapterId: string | null; words?: number; onOpenScene: (id: string) => void; onRenamed?: () => void }) {
  const [p, setP] = useState<any>(null);
  const [issue, setIssue] = useState<any>(null);
  const [depts, setDepts] = useState<string[]>([]);
  const [check, setCheck] = useState<any>(null);
  const [covered, setCovered] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [showCheck, setShowCheck] = useState(false);
  const load = () => {
    api.get(`/api/scenes/${sceneId}/piece`).then(setP).catch((e) => setError(e.message));
    api.get(`/api/scenes/${sceneId}/fact-check`).then(setCheck).catch(() => {});
    api.get(`/api/projects/${ctx.projectId}/covered?sceneId=${sceneId}`).then(setCovered).catch(() => {});
  };
  useEffect(() => { setP(null); load(); api.get(`/api/projects/${ctx.projectId}/press/departments`).then(setDepts).catch(() => {}); }, [sceneId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (chapterId) api.get(`/api/chapters/${chapterId}/issue`).then(setIssue).catch(() => {}); }, [chapterId]);
  const save = async (patch: any) => { setError(''); try { setP(await api.patch(`/api/scenes/${sceneId}/piece`, patch)); if ('headline' in patch) onRenamed?.(); api.get(`/api/scenes/${sceneId}/fact-check`).then(setCheck).catch(() => {}); } catch (e) { setError((e as Error).message); } };
  const saveIssue = async (patch: any) => { if (!chapterId) return; try { setIssue(await api.patch(`/api/chapters/${chapterId}/issue`, patch)); } catch (e) { setError((e as Error).message); } };
  if (!p) return <p className="muted small">Opening the article card.</p>;
  const shape = SHAPES.find((x) => x.key === p.shape);
  const kw = kindWriting(p.shape);
  const drive = DRIVES[kw.drive];
  const near = (covered ?? []).filter((c) => c.shared.length > 0).slice(0, 6);
  const stage = STAGES.find((x) => x.key === p.stage) ?? STAGES[0]!;
  // Prewriting asks the questions that fit the kind of piece; the other stages ask their own.
  const stageQs = stage.key === 'prewriting' ? kw.prompts : stage.questions;
  const th = p.thinking;
  const T = THINK_FIELDS;
  const val = (k: string) => (th[k] ?? '') as string;
  const saveThink = (patch: any) => save({ thinking: patch });
  const checking = stage.key === 'revising' || stage.key === 'editing' || stage.key === 'proofreading';
  const extra = DRIVE_FIELDS[kw.drive];
  const testing = kw.drive === 'position' || kw.drive === 'question';
  const has = (k: string) => !!val(k).trim();
  // Does It Hold Together?: what was planned, set against what is there, for this kind of piece. The judging is hers.
  const holds: [boolean, string][] = [
    [has('thesis'), `The heart of the piece: ${kw.heart}.`],
    ...(kw.drive === 'position' ? [[has('objection') && has('answer'), 'The best objection, and your answer to it.'] as [boolean, string]] : []),
    ...(kw.drive === 'question' ? [[has('observations'), 'Experiences and observations that bear on the question.'] as [boolean, string], [has('discovery'), 'Where you arrived, or what you are still questioning.'] as [boolean, string]] : []),
    ...(kw.drive === 'need' || kw.drive === 'subject' ? [[p.sources.length + p.claims.length > 0, 'Sources or facts behind what you tell the reader.'] as [boolean, string]] : []),
    ...(kw.drive === 'relationship' ? [[has('value'), 'One useful thing you give them.'] as [boolean, string], [has('invitation'), 'One invitation.'] as [boolean, string]] : []),
    [has('takeaway'), 'What the reader takes away.'],
    [p.outline.length > 0 && p.outline.every((o: any) => o.note.trim()), p.outline.length ? 'A line for every move in The Outline.' : 'An outline, so you can see each move is there.'],
    [!!p.headline.trim() && !!p.dek.trim(), 'A headline and a dek that make the same promise as the piece.'],
    ...(p.assignedWords > 0 && typeof words === 'number' ? [[words <= p.assignedWords * 1.1, `Within the assignment: ${words.toLocaleString()} of ${p.assignedWords.toLocaleString()} words.`] as [boolean, string]] : []),
    ...(stage.key === 'proofreading' ? [[!!check?.clear, 'Every fact, quote and link checked.'] as [boolean, string]] : []),
  ];
  const lived = STAGES.map((x) => x.key).filter((k) => p.stagesDone.includes(k) || k === p.stage);
  const drafted = (typeof words === 'number' && words > 0) || ['drafting', 'revising', 'editing', 'proofreading'].includes(p.stage);
  const groups = (Object.keys(DRIVES) as Drive[]).map((d) => ({ d, kinds: SHAPES.filter((x) => KIND_WRITING[x.key]?.drive === d) }));
  return (
    <div className="press-panel">
      <h2>The Article Card</h2>
      <p className="small muted">Everything here saves when you click away.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <div className="press-stage">
        <label className="field press-field"><span>Where I Am in the Writing</span>
          <select value={p.stage} onChange={(e) => void save({ stage: e.target.value })}>{STAGES.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</select></label>
        <p className="small">{stage.what}</p>
        <p className="small muted">{stage.program}</p>
        {lived.length > 1 && <p className="small press-lived">You have worked in {lived.map((k) => STAGES.find((x) => x.key === k)?.name).join(', ')}. The process is not a straight line: go back to any stage when the piece asks for it.</p>}
        {stageQs.length > 0 && (
          <details className="press-teach press-questions">
            <summary>Questions for {stage.key === 'prewriting' && shape ? shape.name : stage.name}</summary>
            <p className="small muted">One at a time, in your own words. Nobody grades these; they are for finding out what you think.</p>
            <Asked items={stageQs} asked={p.asked} onSave={(k, v) => void save({ asked: { [k]: v } })} />
          </details>
        )}
      </div>
      <Pages storeKey="article-card" label="The Article Card" compact pages={[
        { title: 'What Kind of Piece', filled: !!p.shape || p.purposes.length > 0, content: (
          <>
            <p className="small muted">Not every piece starts with something to say. Some start with something to understand. Choose what fits, or stay on Still Discovering until you know.</p>
            <div className="field press-field"><label><span>Kind of Piece</span>
              <select value={p.shape} onChange={(e) => void save({ shape: e.target.value })}>
                <option value="">Still Discovering</option>
                {groups.map((g) => <optgroup key={g.d} label={DRIVES[g.d].name}>{g.kinds.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</optgroup>)}
              </select></label>
              <p className="small press-drive"><strong>{drive.name}.</strong> {drive.line}</p>
              {shape && <div className="press-shape"><p>{shape.what}</p><p className="small"><strong>Use it for:</strong> {shape.when}</p><p className="small"><strong>The common mistake.</strong> {shape.mistake}</p><p className="small press-eg"><strong>Example.</strong> {shape.example}</p></div>}
            </div>
            {p.shape && (
              <details className="press-teach press-blend" open={p.alsoKinds.length > 0}>
                <summary>It Also Has Something Of{p.alsoKinds.length ? `: ${p.alsoKinds.map((k: string) => SHAPES.find((x) => x.key === k)?.name).filter(Boolean).join(', ')}` : ''}</summary>
                <p className="small muted">A piece can live where several kinds meet: a column with something of a devotional, an open letter that also persuades. Your voice may naturally sit at that crossing.</p>
                <div className="press-blend-kinds">{SHAPES.filter((x) => x.key !== p.shape).map((x) => <label key={x.key} className="row small"><input type="checkbox" checked={p.alsoKinds.includes(x.key)} onChange={(e) => void save({ alsoKinds: e.target.checked ? [...p.alsoKinds, x.key] : p.alsoKinds.filter((k: string) => k !== x.key) })} />{x.name}</label>)}</div>
              </details>
            )}
            <fieldset className="press-purposes"><legend>What It Should Do for the Reader</legend>
              {PURPOSE_NAMES.map(([k, l]) => <label key={k} className="row small"><input type="checkbox" checked={p.purposes.includes(k)} onChange={(e) => void save({ purposes: e.target.checked ? [...p.purposes, k] : p.purposes.filter((x: string) => x !== k) })} />{l}</label>)}
            </fieldset>
            <Field label="Who It Is For" value={p.reader} area placeholder="The reader of this piece, if not the publication's usual reader" onSave={(v) => void save({ reader: v })} />
            <h3>Other Ways In</h3>
            <p className="small muted">The same subject can become a column, an informational article, an opinion essay or a letter to your readers, and each asks a different question. Try a few before you choose.</p>
            <Rows label="Other Ways In" rows={p.angles} addLabel="Try Another Way In" empty="None yet."
              blank={() => ({ id: uid(), kind: '', angle: '' })} onSave={(rows) => void save({ angles: rows })}
              cols={[{ key: 'kind', label: 'As', kind: 'select', options: [['', 'Choose a Kind'], ...SHAPES.map((x) => [x.key, x.name] as [string, string])] }, { key: 'angle', label: 'The Way In', kind: 'area' }]} />
            {p.angles.some((a: any) => a.kind && a.kind !== p.shape) && (
              <p className="small">Use one: {p.angles.filter((a: any) => a.kind && a.kind !== p.shape).map((a: any) => <button key={a.id} className="btn link small" onClick={() => void save({ shape: a.kind, ...(a.angle && !p.angle ? { angle: a.angle } : {}) })}>Make It {SHAPES.find((x) => x.key === a.kind)?.name}</button>)}</p>
            )}
            <details className="press-teach"><summary>The Driving Question of Each Kind</summary>
              <ul className="small press-kind-qs">{SHAPES.map((x) => <li key={x.key}><strong>{x.name}:</strong> {KIND_WRITING[x.key]?.prompts[0]?.q ?? x.when}</li>)}</ul>
            </details>
          </>
        ) },
        { title: 'Thinking It Through', filled: !!(val('thesis') || val('origin') || val('topic')), content: (
          <>
            <p className="small muted">Before the writing, the thinking. For {shape ? shape.name : 'a piece still being discovered'}, the heart is <strong>{kw.heart}</strong>. It is allowed to change.</p>
            <Field label={T.origin!.label} value={val('origin')} area t={T.origin} placeholder="Tell it the way you would over coffee" onSave={(v) => void saveThink({ origin: v })} />
            <Field label={T.topic!.label} value={val('topic')} t={T.topic} onSave={(v) => void saveThink({ topic: v })} />
            <Field label={kw.heart} value={val('thesis')} area t={T.heart} placeholder={kw.heartHint} onSave={(v) => void saveThink({ thesis: v })} />
            {testing && (
              <details className="press-teach press-questions">
                <summary>{kw.drive === 'position' ? 'Test Your Thesis' : 'Test Your Question'}</summary>
                <Asked items={THESIS_TESTS.map((q, i) => ({ key: `tt-${i}`, q }))} asked={p.asked} onSave={(k, v) => void save({ asked: { [k]: v } })} />
              </details>
            )}
            {extra.map((k) => <Field key={k} label={T[k]!.label} value={val(k)} area t={T[k]} placeholder={k === 'observations' ? 'One per line' : undefined} onSave={(v) => void saveThink({ [k]: v })} />)}
            {testing && (<>
              <h3>{T.terms!.label}</h3>
              <TeachFold t={T.terms!} />
              <Rows label={T.terms!.label} rows={th.terms} addLabel="Add a Term" empty="None yet. Add any word the piece turns on."
                blank={() => ({ id: uid(), word: '', means: '' })} onSave={(rows) => void saveThink({ terms: rows })}
                cols={[{ key: 'word', label: 'The Word' }, { key: 'means', label: 'What I Mean by It', kind: 'area' }]} />
            </>)}
            <Field label={T.keep!.label} value={val('keep')} area t={T.keep} placeholder="One per line, as they came" onSave={(v) => void saveThink({ keep: v })} />
            <Field label={T.coming!.label} value={val('coming')} area t={T.coming} placeholder="One per line" onSave={(v) => void saveThink({ coming: v })} />
            <DeeperQuestions questions={p.questions} heart={kw.heart} onSave={(questions) => void save({ questions })} onUse={(q) => void saveThink({ thesis: q })} />
            <Field label={T.takeaway!.label} value={val('takeaway')} area t={T.takeaway} onSave={(v) => void saveThink({ takeaway: v })} />
          </>
        ) },
        { title: 'The Outline', filled: p.outline.length > 0, content: (
          <Outline outline={p.outline} shape={shape} onSave={(outline) => void save({ outline })} />
        ) },
        { title: 'Reading My Own Draft', hidden: !drafted, filled: Object.keys(p.asked).some((k) => k.startsWith('rd-') && p.asked[k].trim()) || p.kept.length > 0, content: (
          <ReadingMyDraft p={p} sceneId={sceneId} onSave={(patch) => void save(patch)} onKept={setP} onError={setError} />
        ) },
        { title: 'Does It Hold Together?', hidden: !checking, filled: holds.every(([ok]) => ok), content: (
          <>
            <p className="small muted">What you planned for {shape ? shape.name : 'this piece'}, set against what is there. A blank is a question to ask yourself, not a mark against you.</p>
            <ul className="press-holds">{holds.map(([ok, t]) => <li key={t} data-ok={ok ? 'yes' : undefined}><span className="press-hold-mark" aria-hidden="true" />{t} <span className="sr-only">{ok ? 'There.' : 'Not yet.'}</span></li>)}</ul>
            {val('thesis') && <p className="small"><strong>{kw.heart}:</strong> <span className="press-angle">{val('thesis')}</span></p>}
            {val('takeaway') && <p className="small"><strong>The reader takes away:</strong> <span className="press-angle">{val('takeaway')}</span></p>}
          </>
        ) },
        { title: 'The Piece', filled: !!(p.headline || p.angle), content: (
          <>
            <Field label="Headline" value={p.headline} t={PIECE_FIELDS.headline} onSave={(v) => void save({ headline: v })} />
            <Field label="Dek" value={p.dek} area t={PIECE_FIELDS.dek} onSave={(v) => void save({ dek: v })} />
            <Field label="The Angle" value={p.angle} area t={PIECE_FIELDS.angle} onSave={(v) => void save({ angle: v })} />
            <Field label="Lede" value={p.lede} area t={PIECE_FIELDS.lede} placeholder="Your opening, or a note on how it opens" onSave={(v) => void save({ lede: v })} />
            <Field label="Nut Graf" value={p.nutGraf} area t={PIECE_FIELDS.nutGraf} onSave={(v) => void save({ nutGraf: v })} />
            <Field label="Kicker" value={p.kicker} area t={PIECE_FIELDS.kicker} onSave={(v) => void save({ kicker: v })} />
          </>
        ) },
        { title: 'Where It Stands', filled: p.status !== 'idea' || !!p.deadline, content: (
          <>
            <div className="field press-field"><label><span>Status</span><select value={p.status} onChange={(e) => void save({ status: e.target.value })}>{PIECE_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
            <div className="field press-field"><label><span>Department</span><select value={p.department} onChange={(e) => void save({ department: e.target.value })}><option value="">None</option>{[...new Set([...depts, ...(p.department ? [p.department] : [])])].map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
              <p className="small faint">Departments are set in the Editorial Calendar.</p><TeachFold t={PIECE_FIELDS.department!} /></div>
            <Field label="Deadline" type="date" value={p.deadline} onSave={(v) => void save({ deadline: v })} />
            <Field label="Assigned Length, in Words" value={p.assignedWords ? String(p.assignedWords) : ''} placeholder="800" onSave={(v) => void save({ assignedWords: Number(v.replace(/[^0-9]/g, '')) || 0 })} />
            {p.assignedWords > 0 && typeof words === 'number' && <p className="small press-length">{words.toLocaleString()} of {p.assignedWords.toLocaleString()} words{words > p.assignedWords * 1.1 ? ', over the assignment' : words >= p.assignedWords * 0.9 ? ', right at the assignment' : ''}.</p>}
            <Field label="Byline" value={p.byline} placeholder="Who wrote it, if not you" onSave={(v) => void save({ byline: v })} />
            <Field label="Where It Ran" value={p.publishedUrl} placeholder="The web address, once it is out" onSave={(v) => void save({ publishedUrl: v })} />
            <Field label="Published On" type="date" value={p.publishedOn} onSave={(v) => void save({ publishedOn: v })} />
            <Field label="Tags" value={p.tags.join(', ')} placeholder="boat, harbor, 2012" t={PIECE_FIELDS.tags} onSave={(v) => void save({ tags: v.split(',').map((x) => x.trim()).filter(Boolean) })} />
          </>
        ) },
        { title: 'Sources and Facts', filled: p.sources.length + p.quotes.length + p.claims.length > 0, content: (
          <>
            <p className="small muted">Ink and pencil, the newsroom way: a fact or quote you have confirmed is checked; one you have not is still pencil, and it shows on the fact-check list.</p>
            <h3>Sources</h3>
            <Rows label="Sources" rows={p.sources} addLabel="Add a Source" empty="Nobody yet. A source is a person or a document you got something from."
              blank={() => ({ id: uid(), name: '', role: '', how: '', onRecord: true })} onSave={(rows) => void save({ sources: rows })}
              cols={[{ key: 'name', label: 'Name' }, { key: 'role', label: 'Who They Are' }, { key: 'how', label: 'How to Reach Them, or Where It Is' }, { key: 'onRecord', label: 'On the Record', kind: 'check' }]} />
            <h3>Quotes</h3>
            <Rows label="Quotes" rows={p.quotes} addLabel="Add a Quote" empty="No quotes yet."
              blank={() => ({ id: uid(), text: '', who: '', when: '', verified: false })} onSave={(rows) => void save({ quotes: rows })}
              cols={[{ key: 'text', label: 'The Quote, Word for Word', kind: 'area' }, { key: 'who', label: 'Who Said It' }, { key: 'when', label: 'When' }, { key: 'verified', label: 'Confirmed With Them', kind: 'check' }]} />
            <h3>Facts to Check</h3>
            <Rows label="Facts to Check" rows={p.claims} addLabel="Add a Fact" empty="No facts listed yet. List any date, number, name or claim a reader could check."
              blank={() => ({ id: uid(), text: '', source: '', verified: false })} onSave={(rows) => void save({ claims: rows })}
              cols={[{ key: 'text', label: 'The Fact', kind: 'area' }, { key: 'source', label: 'Where It Comes From' }, { key: 'verified', label: 'Checked', kind: 'check' }]} />
            <h3>The Fact-Check List</h3>
            {stage.key === 'drafting' && !showCheck ? (
              <p className="small muted">While you draft, the checking waits, so nothing pulls you off the page. Keep adding facts and quotes above as you go. <button className="btn link small" onClick={() => setShowCheck(true)}>Show It Anyway</button></p>
            ) : check && (check.clear ? <p className="small press-clear">Nothing left to check in this piece.</p> : (
              <ul className="press-check">{check.items.map((x: any, i: number) => (
                <li key={i}><span className="press-check-kind">{({ claim: 'Fact', quote: 'Quote', link: 'Link', source: 'Source' } as Record<string, string>)[x.kind]}</span> {x.text}<br /><span className="small muted">{x.why}</span>
                  {x.kind === 'link' && <> <button className="btn link small" onClick={() => void save({ checkedLinks: [...p.checkedLinks, x.text] })}>I Checked It</button></>}</li>
              ))}</ul>
            ))}
          </>
        ) },
        { title: `This ${V().Chapter}`, hidden: !chapterId || !issue, content: issue && (
          <>
            <Field label="Date" type="date" value={issue.date} onSave={(v) => void saveIssue({ date: v })} />
            <div className="field press-field"><label><span>Status</span><select value={issue.status} onChange={(e) => void saveIssue({ status: e.target.value })}>{ISSUE_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
            <Field label="Theme" value={issue.theme} t={ISSUE_FIELDS.theme} onSave={(v) => void saveIssue({ theme: v })} />
            <Field label="Subject Line" value={issue.subject} t={ISSUE_FIELDS.subject} onSave={(v) => void saveIssue({ subject: v })} />
            <Field label="Preview Text" value={issue.preview} t={ISSUE_FIELDS.preview} onSave={(v) => void saveIssue({ preview: v })} />
            <Field label="Notes for This Issue" value={issue.note} area onSave={(v) => void saveIssue({ note: v })} />
            <button className="btn link small" onClick={() => ctx.go('calendar')}>Open the Editorial Calendar</button>
          </>
        ) },
        { title: 'Already Covered', filled: near.length > 0, content: (
          <>
            <p className="small muted">Earlier pieces that share words or tags with this one, closest first, so you can build on them instead of repeating them.</p>
            {near.length === 0 ? <p className="small">Nothing close yet. Add a headline, an angle or tags, and pieces like this one show here.</p> : (
              <ul className="press-covered">{near.map((c) => (
                <li key={c.id}><button className="btn link" onClick={() => onOpenScene(c.id)}>{c.headline}</button><span className="small faint"> in {c.issue}{c.date ? `, ${fmtDate(c.date)}` : ''}</span>{c.angle && <span className="small press-angle">{c.angle}</span>}{c.url && <span className="small faint"> Ran at {c.url}.</span>}<span className="small muted"> Shares: {c.shared.join(', ')}</span></li>
              ))}</ul>
            )}
          </>
        ) },
      ]} />
    </div>
  );
}

// ---------------------------------------------------------------- the chapter card, beside a nonfiction chapter

export function ChapterPanel({ chapterId, chapterTitle }: { chapterId: string; chapterTitle: string }) {
  const [c, setC] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { setC(null); api.get(`/api/chapters/${chapterId}/card`).then(setC).catch((e) => setError(e.message)); }, [chapterId]);
  const save = async (patch: any) => { try { setC(await api.patch(`/api/chapters/${chapterId}/card`, patch)); } catch (e) { setError((e as Error).message); } };
  if (!c) return <p className="muted small">Opening the chapter card.</p>;
  return (
    <div className="press-panel">
      <h2>The Chapter Card</h2>
      <p className="small muted">{chapterTitle}. Everything here saves when you click away.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <Pages storeKey="chapter-card" label="The Chapter Card" compact pages={[
        { title: 'Promise and Takeaway', filled: !!(c.promise || c.takeaway), content: (
          <>
            <Field label="The Chapter's Promise" value={c.promise} area t={CHAPTER_FIELDS.promise} onSave={(v) => void save({ promise: v })} />
            <Field label="The Takeaway" value={c.takeaway} area t={CHAPTER_FIELDS.takeaway} onSave={(v) => void save({ takeaway: v })} />
            <Field label="Summary" value={c.summary} area t={CHAPTER_FIELDS.summary} onSave={(v) => void save({ summary: v })} />
          </>
        ) },
        { title: 'Reflection Questions', filled: c.questions.length > 0, content: (
          <Field label="Reflection Questions, One per Line" value={c.questions.join('\n')} area t={CHAPTER_FIELDS.questions} onSave={(v) => void save({ questions: v.split('\n').map((x) => x.trim()).filter(Boolean) })} />
        ) },
        { title: 'Notes', filled: c.notes.length > 0, content: (
          <>
            <TeachFold t={CHAPTER_FIELDS.notes!} />
            <Rows label="Notes" rows={c.notes} addLabel="Add a Note" empty="No notes yet."
              blank={() => ({ id: uid(), phrase: '', note: '' })} onSave={(rows) => void save({ notes: rows })}
              cols={[{ key: 'phrase', label: 'The Words in Your Text' }, { key: 'note', label: 'The Note: Where It Comes From', kind: 'area' }]} />
          </>
        ) },
      ]} />
    </div>
  );
}

// ---------------------------------------------------------------- Editorial Calendar (a publication)

export function CalendarView({ ctx }: { ctx: Ctx }) {
  const [cal, setCal] = useState<any>(null);
  const [corr, setCorr] = useState<any[]>([]);
  const [perm, setPerm] = useState<any[]>([]);
  const [error, setError] = useState('');
  const load = () => {
    api.get(`/api/projects/${ctx.projectId}/calendar`).then(setCal).catch((e) => setError(e.message));
    api.get(`/api/projects/${ctx.projectId}/press/corrections`).then(setCorr).catch(() => {});
    api.get(`/api/projects/${ctx.projectId}/press/permissions`).then(setPerm).catch(() => {});
  };
  useEffect(load, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const putList = async (key: string, value: unknown) => { try { return await api.put(`/api/projects/${ctx.projectId}/press/${key}`, { value }); } catch (e) { setError((e as Error).message); return null; } };
  const newIssue = async () => { try { await api.post(`/api/projects/${ctx.projectId}/new-issue`, {}); load(); } catch (e) { setError((e as Error).message); } };
  if (!cal) return <div className="scroll"><div className="content"><p className="muted">Opening the calendar.</p></div></div>;
  return (
    <div className="scroll"><div className="content press-calendar">
      <h1>Editorial Calendar</h1>
      <p className="muted lead">Every issue by date, with its pieces in the order they run. A piece past its deadline and not yet ready is marked in pink. Click a piece to write it.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <ol className="cal-issues">
        {cal.issues.map((i: any) => (
          <li key={i.id} className="cal-issue" data-late={i.late ? 'yes' : undefined}>
            <div className="cal-when">{i.date ? fmtDate(i.date) : <span className="faint">No date yet</span>}<span className="cal-status">{i.statusName}</span></div>
            <div className="cal-body">
              <h2>{i.title}</h2>
              {i.subject && <p className="small"><strong>Subject line:</strong> {i.subject}</p>}
              {i.theme && <p className="small muted">{i.theme}</p>}
              <ul className="cal-pieces">
                {i.pieces.map((p: any) => (
                  <li key={p.id} data-late={p.late ? 'yes' : undefined}>
                    <button className="btn link" onClick={() => ctx.openScene(p.id)}>{p.title}</button>
                    {p.department && <span className="cal-dept">{p.department}</span>}
                    <span className="small muted"> {p.statusName}{p.deadline ? `, due ${fmtDate(p.deadline)}` : ''}{p.late ? ', late' : ''}. {p.words.toLocaleString()}{p.assignedWords ? ` of ${p.assignedWords.toLocaleString()}` : ''} words.</span>
                  </li>
                ))}
              </ul>
              <p className="small faint">{i.words.toLocaleString()}{cal.issueWords ? ` of a usual ${cal.issueWords.toLocaleString()}` : ''} words in this issue.</p>
            </div>
          </li>
        ))}
      </ol>
      <button className="btn" onClick={() => void newIssue()}>New Issue</button>

      <section className="section" aria-label="Departments">
        <h2>Departments</h2>
        <p className="small muted">The recurring sections your publication carries, such as a column every issue runs. Choose one on each piece's Article Card.</p>
        <DeptEditor value={cal.departments} onSave={async (v) => { const r = await putList('departments', v); if (r) setCal({ ...cal, departments: r }); }} />
      </section>

      <section className="section" aria-label="Corrections">
        <h2>Corrections</h2>
        <p className="small muted">When something you published was wrong: where it ran, what it said, and what is right. Publications that keep a corrections log are trusted more, not less.</p>
        <Rows label="Corrections" rows={corr} addLabel="Add a Correction" empty="No corrections. Keep it that way, but write them down when they come."
          blank={() => ({ id: uid(), date: '', where: '', wrong: '', right: '' })} onSave={async (rows) => { const r = await putList('corrections', rows); if (r) setCorr(r); }}
          cols={[{ key: 'date', label: 'Date', kind: 'date' }, { key: 'where', label: 'Where It Ran' }, { key: 'wrong', label: 'What It Said', kind: 'area' }, { key: 'right', label: 'What Is Right', kind: 'area' }]} />
      </section>

      <PermissionsSection rows={perm} onSave={async (rows) => { const r = await putList('permissions', rows); if (r) setPerm(r); }} />
    </div></div>
  );
}

function DeptEditor({ value, onSave }: { value: string[]; onSave: (v: string[]) => void }) {
  const [t, setT] = useState('');
  return (
    <div>
      <ul className="dept-list">{value.map((d) => <li key={d}>{d} <button className="btn link small" aria-label={`Remove ${d}`} onClick={() => onSave(value.filter((x) => x !== d))}>Remove</button></li>)}</ul>
      <div className="row"><input type="text" value={t} aria-label="A New Department" placeholder="A column every issue runs" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && t.trim()) { onSave([...value, t.trim()]); setT(''); } }} />
        <button className="btn small" disabled={!t.trim()} onClick={() => { onSave([...value, t.trim()]); setT(''); }}>Add Department</button></div>
    </div>
  );
}

const PERM_STATUS: [string, string][] = [['needed', 'Needed'], ['requested', 'Requested'], ['granted', 'Granted'], ['not_needed', 'Not Needed'], ['denied', 'Denied']];
const PERM_KIND: [string, string][] = [['quote', 'A Quote From a Book or Article'], ['lyrics', 'Song Lyrics'], ['scripture', 'Scripture'], ['poem', 'A Poem'], ['photo', 'A Photo or Picture'], ['other', 'Something Else']];

function PermissionsSection({ rows, onSave }: { rows: any[]; onSave: (rows: any[]) => void }) {
  return (
    <section className="section" aria-label="Permissions">
      <h2>Permissions</h2>
      <p className="small muted">Everything you use that someone else owns: quotes, song lyrics, poems, photos and scripture. Who holds the rights, and where your request stands.</p>
      <details className="press-teach"><summary>What Needs Permission</summary>
        <p>Song lyrics almost always do, even a line. So do long quotations, whole poems and photos you did not take. Short quotes used to comment on a work are often fair use in the United States, but fair use is decided case by case, and publishers set their own rules.</p>
        <p><strong>Scripture.</strong> Each Bible translation has its own permission notice, printed on its copyright page and on the publisher's website. Most allow a limited number of verses to be quoted without asking, as long as you print their copyright line, and require permission beyond that. The limits differ by translation, so read the notice for each one you quote (the NIV, NKJV, NLT and The Message each have their own), and copy its required line into your book. The King James Version is in the public domain in the United States.</p>
        <p><strong>The common mistake</strong> is waiting until the book is done. Requests can take months, and a publisher will ask for this list.</p>
        <p className="press-eg"><strong>Example.</strong> Psalm 107:23 to 24 from the NKJV: Scripture, Thomas Nelson, Not Needed (within the translation's limit), with its copyright line copied onto the copyright page.</p>
        <p className="small faint">This is not legal advice. For anything you are unsure of, ask the rights holder or a publishing lawyer.</p>
      </details>
      <Rows label="Permissions" rows={rows} addLabel="Add Something to Clear" empty="Nothing listed yet."
        blank={() => ({ id: uid(), item: '', kind: 'quote', source: '', holder: '', status: 'needed', notes: '' })} onSave={onSave}
        cols={[{ key: 'item', label: 'What You Are Using', kind: 'area' }, { key: 'kind', label: 'Kind', kind: 'select', options: PERM_KIND }, { key: 'source', label: 'Where It Comes From' }, { key: 'holder', label: 'Who Holds the Rights' }, { key: 'status', label: 'Status', kind: 'select', options: PERM_STATUS }, { key: 'notes', label: 'Notes' }]} />
    </section>
  );
}

// ---------------------------------------------------------------- The Back of the Book (a nonfiction book)

const CONSENT: [string, string][] = [['not_asked', 'Not Asked Yet'], ['asked', 'Asked'], ['yes', 'Said Yes'], ['no', 'Said No'], ['not_needed', 'Not Needed']];

export function BackOfBookView({ ctx }: { ctx: Ctx }) {
  const [bib, setBib] = useState<any[]>([]);
  const [perm, setPerm] = useState<any[]>([]);
  const [people, setPeople] = useState<any[]>([]);
  const [terms, setTerms] = useState<string[]>([]);
  const [notes, setNotes] = useState<{ chapter: string; notes: any[] }[]>([]);
  const [error, setError] = useState('');
  const base = `/api/projects/${ctx.projectId}/press`;
  useEffect(() => {
    api.get(`${base}/bibliography`).then(setBib).catch(() => {});
    api.get(`${base}/permissions`).then(setPerm).catch(() => {});
    api.get(`${base}/realPeople`).then(setPeople).catch(() => {});
    api.get(`${base}/indexTerms`).then(setTerms).catch(() => {});
    api.get(`/api/projects/${ctx.projectId}/outline`).then(async (o: any) => {
      const out = await Promise.all(o.chapters.map(async (c: any) => ({ chapter: c.title, notes: (await api.get(`/api/chapters/${c.id}/card`)).notes })));
      setNotes(out.filter((x) => x.notes.length));
    }).catch(() => {});
  }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = async (key: string, value: unknown) => { try { return await api.put(`${base}/${key}`, { value }); } catch (e) { setError((e as Error).message); return null; } };
  const [termText, setTermText] = useState('');
  useEffect(() => setTermText(terms.join('\n')), [terms]);
  return (
    <div className="scroll"><div className="content press-back">
      <h1>The Back of the Book</h1>
      <p className="muted lead">What a nonfiction book keeps behind the story: its notes, its sources, its index, what you need permission to use, and the real people in it. The notes, the bibliography and the index print at the back of every export.</p>
      {error && <div className="notice error" role="alert">{error}</div>}

      <section className="section" aria-label="Notes">
        <h2>Notes</h2>
        <p className="small muted">Kept on each chapter's card (The Chapter Card, beside the page). Here they are together, the way they will print.</p>
        {notes.length === 0 ? <p className="small">No notes yet.</p> : notes.map((n) => (
          <div key={n.chapter} className="back-notes"><h3>{n.chapter}</h3><ul>{n.notes.map((x: any) => <li key={x.id}><em>{x.phrase}</em>: {x.note}</li>)}</ul></div>
        ))}
      </section>

      <section className="section" aria-label="Bibliography">
        <h2>Bibliography</h2>
        <p className="small muted">Every book, article, interview and record you drew on, one per entry, written the way you want it printed. They print in alphabetical order.</p>
        <details className="press-teach"><summary>How to Write an Entry</summary>
          <p>Most trade nonfiction follows the Chicago Manual of Style: author, last name first; title in italics for a book; city and publisher; year. Be consistent above all.</p>
          <p className="press-eg"><strong>Example.</strong> Hale, Cyrus. <em>Tides and Traffic of Port Ellery Harbor.</em> Port Ellery: Harbor Commission, 2019.</p>
        </details>
        <Rows label="Bibliography" rows={bib} addLabel="Add an Entry" empty="No entries yet."
          blank={() => ({ id: uid(), entry: '' })} onSave={async (rows) => { const r = await put('bibliography', rows); if (r) setBib(r); }}
          cols={[{ key: 'entry', label: 'The Entry', kind: 'area' }]} />
      </section>

      <section className="section" aria-label="Index Terms">
        <h2>Index Terms</h2>
        <p className="small muted">The names, places and ideas a reader will want to look up, one per line. The index prints at the back with the chapters each term appears in. (Page numbers come from the final typeset book; a chapter index is what this program can promise.)</p>
        <textarea rows={6} value={termText} aria-label="Index Terms, One per Line" onChange={(e) => setTermText(e.target.value)} onBlur={async () => { const v = termText.split('\n').map((x) => x.trim()).filter(Boolean); const r = await put('indexTerms', v); if (r) setTerms(r); }} />
      </section>

      <PermissionsSection rows={perm} onSave={async (rows) => { const r = await put('permissions', rows); if (r) setPerm(r); }} />

      <section className="section" aria-label="Real People">
        <h2>Real People</h2>
        <p className="small muted">Everyone real who appears in the book: what you call them on the page, and whether they know and agree.</p>
        <details className="press-teach"><summary>Writing About Real People</summary>
          <p>Memoir and narrative nonfiction are about real lives, and other people did not choose to be in your book. Many writers change names and identifying details of private people, ask permission when the material is sensitive, and let people read their passages before publication. Public figures acting in public are treated differently from private people. Ink and pencil help here too: what the record shows can be ink, and what you remember can stay pencil.</p>
          <p><strong>The common mistake</strong> is changing a name and keeping every other detail, so everyone who knows them knows exactly who it is.</p>
          <p className="press-eg"><strong>Example.</strong> The fisherman who saw the boat: appears as "a man who fishes the north cove," Not Asked Yet.</p>
          <p className="small faint">This is not legal advice. For anything that could harm someone or their reputation, ask a publishing lawyer.</p>
        </details>
        <Rows label="Real People" rows={people} addLabel="Add a Person" empty="No one listed yet."
          blank={() => ({ id: uid(), name: '', appearsAs: '', consent: 'not_asked', notes: '' })} onSave={async (rows) => { const r = await put('realPeople', rows); if (r) setPeople(r); }}
          cols={[{ key: 'name', label: 'Their Real Name' }, { key: 'appearsAs', label: 'On the Page As' }, { key: 'consent', label: 'Do They Agree?', kind: 'select', options: CONSENT }, { key: 'notes', label: 'Notes' }]} />
      </section>
    </div></div>
  );
}

// ---------------------------------------------------------------- the book proposal (in The Pitch Kit, a nonfiction book)

export function ProposalSection({ ctx }: { ctx: Ctx }) {
  const [p, setP] = useState<any>(null);
  const [chapters, setChapters] = useState<{ id: string; title: string; summary: string; promise: string }[]>([]);
  const [error, setError] = useState('');
  const url = `/api/projects/${ctx.projectId}/press/proposal`;
  useEffect(() => {
    api.get(url).then(setP).catch((e) => setError(e.message));
    api.get(`/api/projects/${ctx.projectId}/outline`).then(async (o: any) => {
      setChapters(await Promise.all(o.chapters.map(async (c: any) => { const card = await api.get(`/api/chapters/${c.id}/card`); return { id: c.id, title: c.title, summary: card.summary, promise: card.promise }; })));
    }).catch(() => {});
  }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (patch: any) => { try { setP(await api.put(url, { value: { ...p, ...patch } })); } catch (e) { setError((e as Error).message); } };
  const missing = useMemo(() => chapters.filter((c) => !c.summary.trim()).length, [chapters]);
  if (!p) return null;
  return (
    <section className="section proposal" aria-label="The Book Proposal">
      <h2>The Book Proposal</h2>
      <p className="muted">Nonfiction usually sells before it is written, on a proposal: what the book is, who it is for, why you, what it sits beside on the shelf, what is in each chapter, and a sample chapter. Agents and editors read it to see that the book is real and that it will sell.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      <Field label="Overview" value={p.overview} area placeholder="What the book is and why it matters now, in a page or two" onSave={(v) => void save({ overview: v })} />
      <Field label="Who It Is For" value={p.audience} area onSave={(v) => void save({ audience: v })} />
      <Field label="About the Author" value={p.about} area onSave={(v) => void save({ about: v })} />
      <Field label="Your Platform" value={p.platform} area placeholder="Who already listens to you: your newsletter, readers, talks, community" onSave={(v) => void save({ platform: v })} />
      <details className="press-teach"><summary>Why Platform Matters</summary>
        <p>For nonfiction, publishers weigh who already reads, follows or hires you, because those people are the book's first buyers. A platform is not only follower counts: a newsletter, a church or community you teach in, talks you give and clients you serve all count. Say what is true and specific.</p>
        <p><strong>The common mistake</strong> is apologizing for a small platform instead of naming the real one you have.</p>
      </details>
      <Field label="How You Will Help It Sell" value={p.marketing} area onSave={(v) => void save({ marketing: v })} />
      <h3>Comparable Titles</h3>
      <p className="small muted">Two to five recent books (from the last five years or so) that share your book's readers. Not the bestsellers everyone names; books that show an editor where yours sits on the shelf.</p>
      <Rows label="Comparable Titles" rows={p.comps} addLabel="Add a Comparable Title" empty="None yet."
        blank={() => ({ id: uid(), title: '', author: '', year: '', how: '' })} onSave={(rows) => void save({ comps: rows })}
        cols={[{ key: 'title', label: 'Title' }, { key: 'author', label: 'Author' }, { key: 'year', label: 'Year' }, { key: 'how', label: 'How Yours Is Like It, and Different', kind: 'area' }]} />
      <h3>Chapter Summaries</h3>
      <p className="small muted">These come from each chapter's card (The Chapter Card, beside the page). {missing ? `${missing} ${missing === 1 ? 'chapter has' : 'chapters have'} no summary yet.` : 'Every chapter has a summary.'}</p>
      <ol className="proposal-chapters">{chapters.map((c) => <li key={c.id}><strong>{c.title}</strong>{c.promise && <span className="small muted"> {c.promise}</span>}<p className="small">{c.summary || <span className="faint">No summary yet.</span>}</p></li>)}</ol>
      <div className="field press-field"><label><span>Sample Chapter</span>
        <select value={p.sampleChapterId} onChange={(e) => void save({ sampleChapterId: e.target.value })}><option value="">Not chosen</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label></div>
      <p className="small muted">To send it: Import and Export, then Export, choose The Book Proposal under what to include. It comes out with the sample chapter in full.</p>
    </section>
  );
}

// ---------------------------------------------------------------- the media kit, for a publication

/** The Media Kit: what a publication says about itself to new readers, sponsors and partners. It takes the place of
 *  The Pitch Kit for a publication, because a publication pitches readers and sponsors, not agents. */
export function MediaKit({ ctx }: { ctx: Ctx }) {
  const [k, setK] = useState<any>(null);
  const [m, setM] = useState<any>(null);
  const [error, setError] = useState('');
  const url = `/api/projects/${ctx.projectId}/press/mediaKit`;
  useEffect(() => {
    api.get(url).then(setK).catch((e) => setError(e.message));
    api.get(`/api/projects/${ctx.projectId}/press/masthead`).then(setM).catch(() => {});
  }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (patch: any) => { try { setK(await api.put(url, { value: { ...k, ...patch } })); } catch (e) { setError((e as Error).message); } };
  const F = MEDIA_FIELDS;
  const email = (m?.delivery ?? []).includes('email');
  return (
    <div className="scroll"><div className="content pitch-kit media-kit">
      <h1>The Media Kit</h1>
      <p className="lead muted desk-lead">What your publication says about itself: to a new reader deciding whether to sign up, and to a sponsor or partner deciding whether to work with you. You write it here once and keep it current; copy any part of it wherever you need it.</p>
      {error && <div className="notice error" role="alert">{error}</div>}
      {m && (m.tagline || m.promise || m.audience) && (
        <section className="section media-from" aria-label="From Publication Setup">
          <h2>From Publication Setup</h2>
          <dl className="book-desk-plan">
            {m.tagline && <><dt>Tagline</dt><dd>{m.tagline}</dd></>}
            {m.audience && <><dt>Who It Is For</dt><dd>{m.audience}</dd></>}
            {m.promise && <><dt>The Promise</dt><dd>{m.promise}</dd></>}
          </dl>
          <p className="small muted">Your media kit grows from these. Change them in <button className="btn link small" onClick={() => ctx.go('setup')}>Publication Setup</button>.</p>
        </section>
      )}
      {!k ? <p className="muted">Gathering…</p> : (<>
        <section className="section" aria-label="For Readers">
          <h2>For Readers</h2>
          <Field label={F.pitch!.label} value={k.pitch} area t={F.pitch} onSave={(v) => void save({ pitch: v })} />
          <Field label={F.about!.label} value={k.about} area t={F.about} onSave={(v) => void save({ about: v })} />
          <Field label={F.welcome!.label} value={k.welcome} area t={F.welcome} placeholder={email ? 'The email a new subscriber gets first' : 'What a new reader gets first'} onSave={(v) => void save({ welcome: v })} />
        </section>
        <section className="section" aria-label="For Sponsors and Partners">
          <h2>For Sponsors and Partners</h2>
          <Field label={F.readers!.label} value={k.readers} area t={F.readers} onSave={(v) => void save({ readers: v })} />
          <div className="field press-field">
            <span className="press-label">{F.numbers!.label}</span>
            <div className="row media-numbers">
              <Field label="Readers" value={k.count} placeholder="Subscribers or copies" onSave={(v) => void save({ count: v })} />
              {email && <Field label="Open Rate" value={k.openRate} placeholder="For example, 58%" onSave={(v) => void save({ openRate: v })} />}
              <Field label="Counted On" type="date" value={k.countedOn} onSave={(v) => void save({ countedOn: v })} />
            </div>
            <TeachFold t={F.numbers!} />
          </div>
          <h3>{F.rates!.label}</h3>
          <TeachFold t={F.rates!} />
          <Rows label={F.rates!.label} rows={k.rates} addLabel="Add a Rate" empty="No rates yet. Even one clear price makes saying yes easier."
            blank={() => ({ id: uid(), what: '', price: '', notes: '' })} onSave={(rows) => void save({ rates: rows })}
            cols={[{ key: 'what', label: 'What They Get' }, { key: 'price', label: 'Price' }, { key: 'notes', label: 'Notes', kind: 'area' }]} />
          <Field label={F.partners!.label} value={k.partners} area t={F.partners} onSave={(v) => void save({ partners: v })} />
          <Field label={F.contact!.label} value={k.contact} t={F.contact} onSave={(v) => void save({ contact: v })} />
        </section>
      </>)}
    </div></div>
  );
}

/** Questions to think with, each with its own answer, kept on the card. */
function Asked({ items, asked, onSave }: { items: { key: string; q: string }[]; asked: Record<string, string>; onSave: (key: string, v: string) => void }) {
  return (
    <ol className="press-asked">
      {items.map((x) => (
        <li key={x.key}>
          <label className="field"><span>{x.q}</span>
            <textarea rows={2} defaultValue={asked[x.key] ?? ''} key={`${x.key}-${asked[x.key] ?? ''}`} onBlur={(e) => { if (e.target.value !== (asked[x.key] ?? '')) onSave(x.key, e.target.value); }} /></label>
        </li>
      ))}
    </ol>
  );
}

/** The Outline: the piece's moves in order, each with a line for what goes there. Starts from the shape's moves. */
function Outline({ outline, shape, onSave }: { outline: { id: string; move: string; note: string }[]; shape: { key: string; name: string } | undefined; onSave: (o: { id: string; move: string; note: string }[]) => void }) {
  const moves = shape ? KIND_WRITING[shape.key]?.moves : undefined;
  const move = (i: number, d: number) => { const o = [...outline]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j]!, o[i]!]; onSave(o); };
  const set = (i: number, patch: any) => onSave(outline.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <>
      <p className="small muted">The order of your piece, one move at a time, with a line for what goes in each. It is scaffolding, not a formula: rename, reorder or drop any move, and the piece should still sound like you.</p>
      {outline.length === 0 && (
        <p className="small">
          {moves ? <button className="btn small" onClick={() => onSave(moves.map((m) => ({ id: uid(), move: m, note: '' })))}>Lay Out the Moves of {shape!.name}</button>
            : <span className="muted">Choose a Kind of Piece and its moves can be laid out here. Or start your own. </span>}
          {' '}<button className="btn link small" onClick={() => onSave([{ id: uid(), move: 'The Opening', note: '' }])}>Start My Own</button>
        </p>
      )}
      <ol className="press-outline">
        {outline.map((o, i) => (
          <li key={o.id}>
            <div className="row small">
              <input type="text" aria-label={`Move ${i + 1}`} defaultValue={o.move} key={`m-${o.id}-${o.move}`} onBlur={(e) => { if (e.target.value !== o.move) set(i, { move: e.target.value }); }} className="press-move" />
              <button className="btn small" disabled={i === 0} aria-label={`Move ${o.move || i + 1} Up`} onClick={() => move(i, -1)}>Up</button>
              <button className="btn small" disabled={i === outline.length - 1} aria-label={`Move ${o.move || i + 1} Down`} onClick={() => move(i, 1)}>Down</button>
              <button className="btn link small" onClick={() => onSave(outline.filter((_, j) => j !== i))}>Remove</button>
            </div>
            <textarea rows={2} aria-label={`What goes in ${o.move || `move ${i + 1}`}`} placeholder="What goes here" defaultValue={o.note} key={`n-${o.id}-${o.note}`} onBlur={(e) => { if (e.target.value !== o.note) set(i, { note: e.target.value }); }} />
          </li>
        ))}
      </ol>
      {outline.length > 0 && <button className="btn small" onClick={() => onSave([...outline, { id: uid(), move: '', note: '' }])}>Add a Move</button>}
    </>
  );
}

/** Ask a Deeper Question: she forms her own questions with a thinking technique, and keeps them. The program teaches the
 *  technique and offers its pattern; the question is hers. */
function DeeperQuestions({ questions, heart, onSave, onUse }: { questions: { id: string; technique: string; q: string }[]; heart: string; onSave: (q: { id: string; technique: string; q: string }[]) => void; onUse: (q: string) => void }) {
  const [pick, setPick] = useState('');
  const t = TECHNIQUES.find((x) => x.key === pick);
  const set = (i: number, patch: any) => onSave(questions.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <section className="press-deeper" aria-label="Ask a Deeper Question">
      <h3>Ask a Deeper Question</h3>
      <p className="small muted">Learning to ask the question matters as much as answering it. Choose a way of thinking, start from its pattern, and make the question your own. A deeper question rarely arrives from nowhere: each one builds on what you already said.</p>
      <details className="press-teach">
        <summary>How a Deeper Question Is Built</summary>
        <ol className="press-build">{BUILD_STEPS.map((b) => <li key={b.name}><strong>{b.name}.</strong> {b.what} <span className="press-eg">{b.example}</span></li>)}</ol>
        <p className="small"><strong>From the surface to the depths.</strong> The same subject, each question building on the one before:</p>
        <ol className="press-build">{LADDER.map(([level, q]) => <li key={level}><strong>{level}:</strong> <span className="press-eg">{q}</span></li>)}</ol>
        <p className="small"><strong>The common mistake</strong> is asking whether something is good or bad. Establishing a distinction and examining a threshold move past that: something can be both, and the question is what tells them apart, or where one becomes the other.</p>
      </details>
      <div className="press-techniques" role="radiogroup" aria-label="Ways of Thinking">
        {TECHNIQUES.map((x) => <button key={x.key} type="button" role="radio" aria-checked={pick === x.key} className="press-technique" onClick={() => setPick(pick === x.key ? '' : x.key)}>{x.name}</button>)}
      </div>
      {t && (
        <div className="press-technique-teach">
          <p className="small"><strong>{t.pattern}</strong> {t.why}</p>
          <p className="small press-eg"><strong>Example.</strong> {t.example}</p>
          <button className="btn small" onClick={() => { onSave([...questions, { id: uid(), technique: t.key, q: t.pattern }]); setPick(''); }}>Start a Question From This Pattern</button>
        </div>
      )}
      {questions.length > 0 && (
        <ol className="press-myqs">
          {questions.map((x, i) => (
            <li key={x.id}>
              <span className="small faint">{TECHNIQUES.find((y) => y.key === x.technique)?.name ?? 'My Own'}</span>
              <textarea rows={3} aria-label={`My Question ${i + 1}`} defaultValue={x.q} key={`${x.id}-${x.q}`} onBlur={(e) => { if (e.target.value !== x.q) set(i, { q: e.target.value }); }} />
              <div className="row small">
                <button className="btn link small" onClick={() => onUse(x.q)}>Make It {heart}</button>
                <button className="btn link small" onClick={() => onSave(questions.filter((_, j) => j !== i))}>Remove</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <button className="btn link small" onClick={() => onSave([...questions, { id: uid(), technique: '', q: '' }])}>Write a Question of My Own</button>
    </section>
  );
}

/** Reading My Own Draft: keep the draft as it is, read it as a reader first, name the ideas in it and the questions they
 *  raise, and name the craft moves already there. Her own eyes first, before anyone else's assessment. */
function ReadingMyDraft({ p, sceneId, onSave, onKept, onError }: { p: any; sceneId: string; onSave: (patch: any) => void; onKept: (p: any) => void; onError: (m: string) => void }) {
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  async function keep() {
    try { onKept(await api.post(`/api/scenes/${sceneId}/piece/keep`, { name })); setName(''); } catch (e) { onError((e as Error).message); }
  }
  const when = (iso: string) => { const d = new Date(iso); return `${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace('AM', 'a.m.').replace('PM', 'p.m.')}`; };
  return (
    <>
      <p className="small muted">Read your draft with your own eyes before anyone else's. First as a reader, then as its writer: what works, what surprised you, what it turned out to be, and what is worth exploring when you revise.</p>
      <h3>Keep This Version</h3>
      <p className="small muted">Save the draft exactly as it is, word for word, before you change it. A first draft is a record of your unfiltered thinking; keep it. Your page is not touched.</p>
      <div className="row small">
        <input type="text" aria-label="Name This Version" placeholder={`Version ${p.kept.length + 1}`} value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 220 }} />
        <button className="btn small" onClick={() => void keep()}>Keep This Version</button>
      </div>
      {p.kept.length > 0 && (
        <ul className="press-kept">{p.kept.map((v: any) => (
          <li key={v.id}><strong>{v.name}</strong> <span className="small muted">{when(v.at)}, {v.words.toLocaleString()} words</span>{' '}
            <button className="btn link small" aria-expanded={open === v.id} onClick={() => setOpen(open === v.id ? null : v.id)}>{open === v.id ? 'Close It' : 'Read It'}</button>
            {open === v.id && <div className="press-kept-text">{v.text || 'This version was blank.'}</div>}</li>
        ))}</ul>
      )}
      <h3>As a Reader First</h3>
      <Asked items={READER_FIRST} asked={p.asked} onSave={(k, v) => onSave({ asked: { [k]: v } })} />
      <h3>Ideas in My Draft</h3>
      <p className="small muted">Each idea your draft holds, with a question to explore when you revise. These are not corrections; they are ways to go deeper. Ask a Deeper Question, on Thinking It Through, helps you form them.</p>
      <Rows label="Ideas in My Draft" rows={p.ideas} addLabel="Add an Idea" empty="None yet."
        blank={() => ({ id: uid(), idea: '', question: '' })} onSave={(rows) => onSave({ ideas: rows })}
        cols={[{ key: 'idea', label: 'The Idea' }, { key: 'question', label: 'A Question to Explore', kind: 'area' }]} />
      <h3>Craft Moves</h3>
      <p className="small muted">Moves writers use, by name. You may already be using some without knowing what they are called. Note where each one is in your draft, or leave it.</p>
      <ul className="press-craft">{CRAFT_MOVES.map((m) => (
        <li key={m.key}>
          <details className="press-teach"><summary>{m.name}{p.craft[m.key]?.trim() ? <span className="press-craft-used"> Used</span> : null}</summary>
            <p className="small">{m.what}</p>
            <p className="small"><strong>Why it works.</strong> {m.why}</p>
            <p className="small"><strong>The common mistake.</strong> {m.mistake}</p>
            <p className="small press-eg"><strong>Example.</strong> {m.example}</p>
            <Field label="Where I Used It" value={p.craft[m.key] ?? ''} area onSave={(v) => onSave({ craft: { [m.key]: v } })} />
          </details>
        </li>
      ))}</ul>
    </>
  );
}
