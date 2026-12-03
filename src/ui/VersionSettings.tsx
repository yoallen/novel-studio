// Versions and File Names, on page 1 of a book's Settings: each book keeps its own choices,
// and each document its own version number. Saved with Save Settings.
import { DOC_KEYS, DOC_NAMES, NAMINGS, NAMING_NAMES, planVersion, readVersions, type VersionSettings } from '../core/io/versions';

export function VersionSettingsSection({ value, onChange, title }: { value: VersionSettings | undefined; onChange: (v: VersionSettings) => void; title: string }) {
  const v = readVersions(value);
  const set = (patch: Partial<VersionSettings>) => onChange({ ...v, ...patch });
  const now = new Date();
  const safe = (title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'novel').slice(0, 80);
  // The examples show the manuscript as it stands: the version it is on now.
  const example = (naming = v.naming, key: 'manuscript' | 'planning' = 'manuscript') =>
    planVersion({ vs: { ...v, naming, when: 'say_so', numbers: { ...v.numbers, [key]: Math.max(v.numbers[key], 1) } }, state: {}, key, whole: true, hash: '', now, newVersion: false, title: safe });
  const ms = example(), pb = example(v.naming, 'planning');
  return (
    <section className="section settings-section" id="set-versions" aria-labelledby="versions-h">
      <h2 id="versions-h">Versions and File Names</h2>
      <p className="muted" style={{ maxWidth: '40rem' }}>How this book's exported files are named and stamped, so you always know which copy is the newest. Each document keeps its own version number, and each book keeps its own choices.</p>

      <h3>How Files Are Named</h3>
      <fieldset className="version-choices">
        <legend className="sr-only">How Files Are Named</legend>
        {NAMINGS.map((n) => (
          <label key={n}><input type="radio" name="version-naming" checked={v.naming === n} onChange={() => set({ naming: n })} /> <strong>{NAMING_NAMES[n]}</strong>: <span className="muted">{example(n).stem}.docx</span></label>
        ))}
      </fieldset>

      <h3>When the Version Number Goes Up</h3>
      <fieldset className="version-choices">
        <legend className="sr-only">When the Version Number Goes Up</legend>
        <label><input type="radio" name="version-when" checked={v.when === 'every'} onChange={() => set({ when: 'every' })} /> <strong>Every Time I Export</strong>: <span className="muted">each time the document has changed. The same draft in another format keeps its number.</span></label>
        <label><input type="radio" name="version-when" checked={v.when === 'say_so'} onChange={() => set({ when: 'say_so' })} /> <strong>Only When I Say So</strong>: <span className="muted">the Export page asks, each time, whether this is a new version</span></label>
      </fieldset>

      <h3>Where Each Document Stands</h3>
      <div className="version-numbers">
        {DOC_KEYS.map((k) => (
          <label key={k}><span>{DOC_NAMES[k]}</span><input type="number" min={0} max={99999} aria-label={`${DOC_NAMES[k]} Version`} value={v.numbers[k]} onChange={(e) => set({ numbers: { ...v.numbers, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) } })} /></label>
        ))}
      </div>
      <p className="muted small" style={{ maxWidth: '40rem', margin: '0 0 1.2rem' }}>The version each document is on. A document you have not exported yet is on 0, and its first file is version 1. Every form of the manuscript shares one number: Working, Editorial, Beta Reader, Print Review and E-book. Version 7 in Word and version 7 as a PDF are the same draft.</p>

      <h3>The Stamp Inside the File</h3>
      <fieldset className="version-choices">
        <legend className="sr-only">The Stamp Inside the File</legend>
        <label><input type="radio" name="version-stamp" checked={v.stamp === 'none'} onChange={() => set({ stamp: 'none' })} /> <strong>No Stamp</strong></label>
        <label><input type="radio" name="version-stamp" checked={v.stamp === 'title'} onChange={() => set({ stamp: 'title' })} /> <strong>On the Title Page</strong>: <span className="muted">or at the top, when there is no title page</span></label>
        <label><input type="radio" name="version-stamp" checked={v.stamp === 'foot'} onChange={() => set({ stamp: 'foot' })} /> <strong>At the Foot of Every Page</strong>: <span className="muted">an e-book has no pages, so it goes at the end</span></label>
      </fieldset>

      <p className="version-preview small">
        Your manuscript: <strong>{ms.stem}.docx</strong><br />
        Your Planning Binder: <strong>{pb.stem}.docx</strong><br />
        {v.stamp === 'none' ? 'No stamp inside.' : <>Stamped like this: <em>{pb.stamp}</em></>}
      </p>
    </section>
  );
}
