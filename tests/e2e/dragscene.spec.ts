import { test, expect } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// Movement: drag a scene in the Binder; the others make room, and a line says where it went.
test('a scene dragged in the Binder lands where she drops it', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const ch = await (await request.post(`/api/projects/${pid}/chapters`, { headers: H, data: { title: 'The Storm' } })).json();
  for (const t of ['The storm', 'Ana at the door', 'The morning after', "The keeper's cottage"]) await request.post(`/api/chapters/${ch.id}/scenes`, { headers: H, data: { title: t, text: `${t}.` } });
  await page.reload();
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  const row = (t: string) => page.locator('.scene-item').filter({ hasText: t });
  await row("The keeper's cottage").dragTo(row('The morning after'));
  await expect(page.locator('.binder-moved')).toHaveText(`"The keeper's cottage" now comes before "The morning after". Your page numbers follow.`);
  const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  expect(o.chapters.find((c: any) => c.id === ch.id).scenes.map((s: any) => s.title)).toEqual(['The storm', 'Ana at the door', "The keeper's cottage", 'The morning after']);
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/binder-drag.png` }); }
});
