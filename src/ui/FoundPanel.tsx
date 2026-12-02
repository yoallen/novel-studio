import { useState } from 'react';
import type { Ctx } from './App';
import { addRecord, notAName, told } from './addToBrain';

export interface FoundReport {
  names: { name: string; count: number; sceneIds: string[]; firstSceneId: string; firstSceneTitle: string }[];
  scene: { id: string; title: string; planned: boolean; onBeat: boolean } | null;
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** New on your pages: names that match no record, and a scene with no plan or beat. It only offers. */
export function FoundPanel({ ctx, report, where, onDone, onOpenPlan, onPlaceOnBeat, list }: {
  ctx: Ctx; report: FoundReport; where: string; onDone?: () => void;
  onOpenPlan?: (sceneId: string) => void; onPlaceOnBeat?: (sceneId: string) => void;
  /** On Where was I?, a plain list: no heading line and no Later. */
  list?: boolean;
}) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [thing, setThing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const names = report.names.filter((n) => !gone.has(n.name));
  const drop = (name: string) => setGone((g) => new Set([...g, name]));
  const bornIn = (n: FoundReport['names'][number]) => ({ sceneId: n.firstSceneId, title: n.firstSceneTitle });

  async function act(name: string, f: () => Promise<unknown>) {
    setError('');
    try { await f(); drop(name); } catch (e) { setError((e as Error).message); }
  }
  async function addAll() {
    setError('');
    try { for (const n of names) await addRecord(ctx.projectId, 'character', n.name, bornIn(n)); told(`${names.length} new characters in your Story Brain.`); onDone?.(); }
    catch (e) { setError((e as Error).message); }
  }
  const scene = report.scene;
  const nothingLeft = names.length === 0 && !scene;

  return (
    <section className="found-pages" aria-label="New on your pages">
      {!list && <h2>New on your pages</h2>}
      {!list && <p className="small muted found-where">{where}</p>}
      {error && <p className="notice error small" role="alert">{error}</p>}
      {names.length > 0 && (
        <>
          {!list && <h3>Names that match no record</h3>}
          <ul className="found-names">
            {names.map((n) => (
              <li key={n.name}>
                <div><strong>{n.name}</strong> <span className="small faint">{times(n.count)}</span></div>
                {thing === n.name ? (
                  <div className="row">
                    <button className="btn small write" onClick={() => void act(n.name, () => addRecord(ctx.projectId, 'location', n.name, bornIn(n)))}>A place</button>
                    <button className="btn small" onClick={() => void act(n.name, () => addRecord(ctx.projectId, 'object', n.name, bornIn(n)))}>An object</button>
                    <button className="btn link small" onClick={() => setThing(null)}>Back</button>
                  </div>
                ) : (
                  <div className="row">
                    <button className="btn small write" onClick={() => void act(n.name, () => addRecord(ctx.projectId, 'character', n.name, bornIn(n)))}>Add as a character</button>
                    <button className="btn small" onClick={() => setThing(n.name)}>A place or object</button>
                    <button className="btn link small" onClick={() => void act(n.name, () => notAName(ctx.projectId, n.name))}>Not a name</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {scene && (
        <>
          <h3>This scene</h3>
          <p className="small">{!scene.planned && !scene.onBeat ? 'It has no plan line and sits on no beat yet.' : !scene.planned ? 'It has no plan line yet.' : 'It sits on no beat yet.'}</p>
          <div className="row">
            {!scene.planned && onOpenPlan && <button className="btn small" onClick={() => onOpenPlan(scene.id)}>Write its plan line</button>}
            {!scene.onBeat && onPlaceOnBeat && <button className="btn small" onClick={() => onPlaceOnBeat(scene.id)}>Place it on a beat</button>}
          </div>
        </>
      )}
      {!list && (
        <div className="row found-end">
          {names.length > 1 && <button className="btn" onClick={() => void addAll()}>{names.length === 2 ? 'Add both names as characters' : `Add all ${names.length} names as characters`}</button>}
          <button className="btn link small" onClick={() => onDone?.()}>{nothingLeft ? 'Done' : 'Later'}</button>
        </div>
      )}
    </section>
  );
}
