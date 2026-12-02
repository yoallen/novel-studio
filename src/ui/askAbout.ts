import { api } from './api';
import type { Ctx } from './App';

// Kept apart from the Conversations view, so an edition without it (Mosaic & Ink) never loads that view.
/** Start a conversation focused on one record or scene and open it (the "Ask about this" entry points). */
export async function askAbout(ctx: Ctx, input: { title: string; elementId?: string | null; sceneId?: string | null }) {
  const c = await api.post(`/api/projects/${ctx.projectId}/conversations`, { title: input.title, focusElementId: input.elementId ?? null, mode: 'discuss' });
  try {
    sessionStorage.setItem('ns-conv', c.id);
    if (input.sceneId) sessionStorage.setItem(`ns-conv-scene-${c.id}`, input.sceneId);
  } catch { /* ignore */ }
  ctx.go('conversations');
}
