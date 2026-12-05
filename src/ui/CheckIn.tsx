import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Ctx } from './App';
import { HAS_AI } from '../edition';
import { BRAND } from '../brand';
import { FEELS, checkinReply, type Feel } from '../core/checkin';

// How Did Today Feel?: when the coach or the Sounding Board is on, closing the program after a real
// session asks how it felt, answers what she said, and keeps both in the Scratch Pad as a journal.

const bridge = () => (window as any).storyCanon as { onCloseAsked?: (fn: () => void) => void; closeNow?: () => void } | undefined;
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();

export function CheckIn({ ctx }: { ctx: Ctx }) {
  const [open, setOpen] = useState(false);
  const [feel, setFeel] = useState<Feel | null>(null);
  const [words, setWords] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [wrote, setWrote] = useState(0);
  const started = useRef(Date.now());
  const on = ctx.settings?.coach !== false || HAS_AI;

  useEffect(() => {
    const b = bridge();
    if (!b?.onCloseAsked) return;
    b.onCloseAsked(async () => {
      if (!on) { b.closeNow?.(); return; }
      const minutes = Math.round((Date.now() - started.current) / 60_000);
      let today = 0;
      try { today = (await api.get(`/api/projects/${ctx.projectId}/progress${tz ? `?tz=${encodeURIComponent(tz)}` : ''}`)).todayWords ?? 0; } catch { /* still ask */ }
      if (today <= 0 && minutes < 10) { b.closeNow?.(); return; }
      setWrote(today); setOpen(true);
    });
  }, [ctx.projectId, on]);

  if (!open) return null;
  const minutes = Math.round((Date.now() - started.current) / 60_000);
  async function answer() {
    const r = checkinReply({ feel, words, wrote, minutes, name: String(ctx.settings?.authorName || '').trim().split(/\s+/)[0] || null });
    setReply(r);
    const label = FEELS.find((f) => f.key === feel)?.label;
    const body = [label ? `It felt ${label.toLowerCase()}.` : '', words.trim(), '', `The coach: ${r}`].filter((x, i) => x || i === 2).join('\n').trim();
    try { await api.post(`/api/projects/${ctx.projectId}/pad`, { body, kind: 'checkin' }); } catch { /* the answer still shows */ }
  }
  const close = () => bridge()?.closeNow?.();
  return (
    <div className="overlay" role="presentation">
      <div className="dialog checkin" role="dialog" aria-modal="true" aria-labelledby="checkin-h">
        {!reply ? (
          <>
            <h2 id="checkin-h">How Did Today Feel?</h2>
            <p className="muted">Before you go: choose a word, tell it in your own words, or both.</p>
            <div className="row checkin-feels" role="group" aria-label="How It Felt">
              {FEELS.map((f) => <button key={f.key} className="btn" aria-pressed={feel === f.key} onClick={() => setFeel(feel === f.key ? null : f.key)}>{f.label}</button>)}
            </div>
            <label className="field"><span>In Your Own Words (Optional)</span>
              <textarea value={words} onChange={(e) => setWords(e.target.value)} placeholder="What happened today, what surprised you, what's still on your mind." /></label>
            <div className="row">
              <button className="btn write" disabled={!feel && !words.trim()} onClick={() => void answer()}>Tell the Coach</button>
              <button className="btn link" onClick={close}>Close Without Answering</button>
            </div>
          </>
        ) : (
          <>
            <p className="checkin-reply">{reply}</p>
            <p className="small muted">Kept in your Scratch Pad, with today's date.</p>
            <div className="row"><button className="btn write" onClick={close}>Close {BRAND.name}</button></div>
          </>
        )}
      </div>
    </div>
  );
}
