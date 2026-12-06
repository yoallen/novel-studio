// Read Aloud: her page split into narration and dialogue, with each line of dialogue given to the character who
// says it, so each character can be read in a voice of their own. Rules only; it reads, it never changes a word.

export interface Part { text: string; start: number; speaker: string | null }
export interface Speaker { id: string; names: string[] }

const QUOTE = /[“"]([^”"]*)[”"]?/g;

function nameAt(text: string, people: Speaker[], near: number): string | null {
  let best: { id: string; d: number } | null = null;
  for (const p of people) for (const n of p.names) {
    if (n.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'gu');
    for (const m of text.matchAll(re)) { const d = Math.abs(m.index! - near); if (!best || d < best.d) best = { id: p.id, d }; }
  }
  return best?.id ?? null;
}

/** Narration and dialogue in reading order. A paragraph's dialogue goes to the character named beside it; when no
 *  one is named, two people trading lines are followed back and forth. Everything else is the narrator's. */
export function readingParts(text: string, people: Speaker[]): Part[] {
  const out: Part[] = [];
  const recent: string[] = []; // speakers of the last quoted paragraphs, newest first
  let at = 0;
  for (const para of text.split('\n')) {
    const quotes = [...para.matchAll(QUOTE)].filter((m) => m[0].length > 2);
    if (!quotes.length) { if (para.trim()) out.push({ text: para, start: at, speaker: null }); at += para.length + 1; continue; }
    const outside = para.replace(QUOTE, (m) => ' '.repeat(m.length));
    let who = nameAt(outside, people, quotes[0]!.index!);
    if (!who && recent.length >= 2 && recent[0] !== recent[1]) who = recent[1]!;
    if (who) { recent.unshift(who); recent.length = Math.min(recent.length, 4); }
    let i = 0;
    for (const q of quotes) {
      if (q.index! > i && para.slice(i, q.index!).trim()) out.push({ text: para.slice(i, q.index!), start: at + i, speaker: null });
      out.push({ text: q[0], start: at + q.index!, speaker: who });
      i = q.index! + q[0].length;
    }
    if (para.slice(i).trim()) out.push({ text: para.slice(i), start: at + i, speaker: null });
    at += para.length + 1;
  }
  return out;
}

/** The first line of dialogue a character speaks on the page, to sample their voice with. */
export function firstLineOf(parts: Part[], id: string) {
  const p = parts.find((x) => x.speaker === id);
  return p ? p.text.replace(/^[“"]|[”"]$/g, '').trim() : '';
}

// ----- online voices -----
export interface ReadPart { text: string; start: number; voice: string }
export const isOnline = (voice: string) => voice.startsWith('azure:') || voice.startsWith('elevenlabs:');

/** Neighbouring parts in the same online voice go as one request: fewer calls, and the voice keeps its flow. */
export function joinOnline(parts: ReadPart[], max = 3500): ReadPart[] {
  const out: ReadPart[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && isOnline(p.voice) && last.voice === p.voice && last.text.length + p.text.length < max && last.start + last.text.length <= p.start) {
      last.text = last.text + ' '.repeat(p.start - (last.start + last.text.length)) + p.text;
    } else out.push({ ...p });
  }
  return out;
}

