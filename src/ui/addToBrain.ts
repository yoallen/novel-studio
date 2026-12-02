// Adding what came to her on the page to the Story Brain, without leaving the page (Yolanda, 2026-12-02).
// Used by the box over the page (Ctrl+Shift+A, or right-click on selected words), by New on your pages beside
// the page, and by the same list on Where was I?. Everything comes in as an idea in pencil, never decided,
// and a new record remembers the scene where it began.

import { api } from './api';

export const told = (message: string) => window.dispatchEvent(new CustomEvent('ns-captured', { detail: { message } }));

/** Where a record began on the page, kept with it and shown beside its Tag. */
export interface BornIn { sceneId: string; title: string }

export const KIND_WORD: Record<string, string> = { character: 'character', location: 'place', object: 'object' };

export async function addRecord(projectId: string, kind: 'character' | 'location' | 'object', title: string, bornIn: BornIn | null) {
  const el = await api.post(`/api/projects/${projectId}/elements`, { kind, title: title.trim(), ...(bornIn ? { attrs: { born_in: bornIn } } : {}) });
  told(`${title.trim()} is a new ${KIND_WORD[kind]} in your Story Brain.`);
  return el;
}

export async function addToField(element: { id: string; title: string }, field: { field: string; label: string }, text: string, bornIn: BornIn | null) {
  await api.post(`/api/elements/${element.id}/statements`, { field: field.field, value: text.trim(), status: 'developing', ...(bornIn ? { note: `From the page, in "${bornIn.title}".` } : {}) });
  told(`Added to ${element.title}, ${field.label}.`);
}

export async function capture(projectId: string, sceneId: string | null, text: string, kind: 'thought' | 'question' | 'idea') {
  if (sceneId) await api.post(`/api/scenes/${sceneId}/capture`, { text: text.trim(), kind, urgency: 'later' });
  else await api.post(`/api/projects/${projectId}/capture`, { text: text.trim(), kind });
  told(kind === 'thought' ? 'Saved with your captured thoughts, to sort later.' : kind === 'question' ? 'Saved as a question.' : 'Saved as an idea.');
}

export async function notAName(projectId: string, name: string) {
  await api.post(`/api/projects/${projectId}/found/not-a-name`, { name });
}
