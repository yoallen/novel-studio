import { useEffect, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';

// The Mood Board: pictures and links for places, faces and atmosphere. Drop a picture in or choose one, paste a
// link, and tie any of them to a record so it shows on that record's page. Pictures are made small enough to
// keep inside the novel, so they travel with it and its backups.
interface Item { id: string; kind: 'picture' | 'link'; title: string; url: string; data: string; element_id: string | null }

/** A picture made no wider or taller than 1600 pixels, as a JPEG, so the novel stays light. */
async function shrink(file: File): Promise<string> {
  // Read as a data: address, the only kind of picture address this window allows.
  const url = await new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(new Error('That file could not be read.')); r.readAsDataURL(file); });
  return shrinkData(url);
}

/** The same, from a picture already read as a data: address (a picture brought from the Research Room). */
export async function shrinkData(url: string): Promise<string> {
  {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('That file is not a picture this program can open.')); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fffdf9'; g.fillRect(0, 0, c.width, c.height); // a see-through picture sits on paper, never on black
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  }
}

export function MoodBoard({ ctx, onOpen }: { ctx: Ctx; onOpen: (id: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [records, setRecords] = useState<{ id: string; title: string; kind: string }[]>([]);
  const [link, setLink] = useState(''); const [linkTitle, setLinkTitle] = useState('');
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');
  const load = () => api.get(`/api/projects/${ctx.projectId}/mood`).then(setItems).catch((e) => setErr(e.message));
  useEffect(() => { void load(); api.get(`/api/projects/${ctx.projectId}/elements`).then((l: any[]) => setRecords(l.filter((e) => ['character', 'location', 'object', 'storyline', 'scene_plan', 'event', 'storyworld'].includes(e.kind)).map((e) => ({ id: e.id, title: e.title, kind: e.kind })))).catch(() => {}); }, [ctx.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); await load(); } catch (e) { setErr((e as Error).message); } };
  const addFiles = (files: FileList | File[]) => act(async () => { for (const f of [...files].filter((x) => x.type.startsWith('image/')).slice(0, 12)) await api.post(`/api/projects/${ctx.projectId}/mood`, { kind: 'picture', title: f.name.replace(/\.[^.]+$/, ''), data: await shrink(f) }); });
  const name = (id: string | null) => records.find((r) => r.id === id)?.title ?? '';
  return (
    <div className="mood">
      <h2>Mood Board</h2>
      <p className="muted">Pictures and links for places, faces and atmosphere. Drop a picture in, or paste a link. Tie any of them to a record, and it shows on that record's page.</p>
      {err && <div className="notice error" role="alert">{err}</div>}
      <div className={`mood-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles(e.dataTransfer.files); }}>
        <p>Drop pictures here, or <label className="mood-choose">choose pictures from your computer<input type="file" accept="image/*" multiple onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} /></label></p>
        <form className="row mood-link" onSubmit={(e) => { e.preventDefault(); void act(() => api.post(`/api/projects/${ctx.projectId}/mood`, { kind: 'link', url: link, title: linkTitle })).then(() => { setLink(''); setLinkTitle(''); }); }}>
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-label="A Link" />
          <input type="text" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} placeholder="What it is (optional)" aria-label="What the Link Is" />
          <button className="btn" type="submit" disabled={!link.trim()}>Add the Link</button>
        </form>
      </div>
      {items && items.length === 0 && <p className="small muted">Nothing on the board yet.</p>}
      <div className="mood-grid">
        {items?.map((it) => (
          <figure key={it.id} className={`mood-item ${it.kind}`}>
            {it.kind === 'picture' ? <img src={it.data} alt={it.title || 'A picture on the mood board'} /> : <div className="mood-linkcard"><span className="small muted">A link</span><a href={it.url} target="_blank" rel="noreferrer">{it.title}</a></div>}
            <figcaption>
              <input className="mood-title" type="text" defaultValue={it.title} aria-label="Caption" placeholder="A caption" onBlur={(e) => { if (e.target.value !== it.title) void act(() => api.patch(`/api/mood/${it.id}`, { title: e.target.value })); }} />
              <label className="small mood-tie">Tied To
                <select value={it.element_id ?? ''} onChange={(e) => void act(() => api.patch(`/api/mood/${it.id}`, { elementId: e.target.value || null }))}>
                  <option value="">No Record</option>
                  {records.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                </select>
              </label>
              {it.kind === 'picture' && it.url && <span className="small muted mood-from">From <a href={it.url} target="_blank" rel="noreferrer">{(() => { try { return new URL(it.url).hostname.replace(/^www\./, ''); } catch { return it.url; } })()}</a></span>}
              <span className="row small">
                {it.element_id && <button className="btn link small" onClick={() => onOpen(it.element_id!)}>Open {name(it.element_id)}</button>}
                <button className="btn link small" onClick={() => void act(() => api.del(`/api/mood/${it.id}`))}>Take Off the Board</button>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

/** On a record's page: the pictures and links tied to it on the Mood Board. Shows nothing when there are none. */
export function MoodStrip({ ctx, elementId }: { ctx: Ctx; elementId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { api.get(`/api/projects/${ctx.projectId}/mood?element=${elementId}`).then(setItems).catch(() => setItems([])); }, [ctx.projectId, elementId]);
  if (!items.length) return null;
  return (
    <section className="section mood-strip" aria-label="From the Mood Board">
      <h3 className="small">From the Mood Board</h3>
      <div className="mood-strip-row">
        {items.map((it) => it.kind === 'picture'
          ? <figure key={it.id}><img src={it.data} alt={it.title || 'A picture from the mood board'} />{it.title && <figcaption className="small">{it.title}</figcaption>}</figure>
          : <a key={it.id} className="mood-strip-link small" href={it.url} target="_blank" rel="noreferrer">{it.title}</a>)}
      </div>
    </section>
  );
}
