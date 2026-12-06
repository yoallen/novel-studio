import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('a scene card can stand on a beat from any method, with no structure chosen', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const card = await (await request.post(`/api/projects/${pid}/cards`, { headers: H, data: { title: 'The Empty Boat' } })).json();
  await page.evaluate((id) => sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })), card.id);
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  const face = page.getByRole('region', { name: 'The Scene at a Glance' });
  await expect(face).toContainText('Not on a beat yet');
  await face.getByRole('button', { name: 'Choose a Beat' }).click();
  await face.getByLabel('Beat').selectOption({ label: 'The Ordeal' });
  await expect(face).toContainText("The Ordeal (The Hero's Journey)");
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/card-beat.png` }); }
  await face.getByRole('button', { name: 'Change the Beat' }).click();
  await face.getByLabel('Beat').selectOption('');
  await expect(face).toContainText('Not on a beat yet');
});
