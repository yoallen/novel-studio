// Spelling: the computer's own spelling check (desktop only), with This Book's Words and My Dictionary.
// This Book's Words are taught to the spelling check while the book is open and untaught when another opens.
import { api } from './api';

interface Spell { isMisspelled: (w: string) => boolean; suggestions: (w: string) => string[]; learn: (ws: string[]) => Promise<void>; forget: (ws: string[]) => Promise<void> }
export const speller = (): Spell | null => ((window as any).storyCanon?.spell as Spell | undefined) ?? null;

const MINE = 'ns-my-words';
const mine = (): string[] => { try { return JSON.parse(localStorage.getItem(MINE) ?? '[]'); } catch { return []; } };
let taught: string[] = [];

/** Every word this book accepts: its own list and every word on its style sheet. */
export function bookWordsOf(settings: any): string[] {
  const sheet = ((settings?.styleSheet ?? []) as { word: string }[]).flatMap((r) => r.word.split(/\s+/));
  return [...new Set([...(settings?.bookWords ?? []), ...sheet].map((w: string) => w.trim()).filter(Boolean))];
}

/** Teach the spelling check this book's words, and untaught the last book's (never her own dictionary's). */
export async function teachBook(settings: any) {
  const s = speller(); if (!s) return;
  const next = bookWordsOf(settings);
  const keep = new Set([...mine(), ...next]);
  const drop = taught.filter((w) => !keep.has(w));
  if (drop.length) await s.forget(drop).catch(() => {});
  if (next.length) await s.learn(next).catch(() => {});
  taught = next;
}

export async function addToBook(projectId: string, settings: any, word: string) {
  const list = [...new Set([...(settings?.bookWords ?? []), word])];
  await api.patch(`/api/projects/${projectId}/settings`, { bookWords: list });
  await speller()?.learn([word]).catch(() => {});
  taught = [...new Set([...taught, word])];
}

export async function addToMine(word: string) {
  try { localStorage.setItem(MINE, JSON.stringify([...new Set([...mine(), word])])); } catch { /* fine */ }
  await speller()?.learn([word]).catch(() => {});
}
