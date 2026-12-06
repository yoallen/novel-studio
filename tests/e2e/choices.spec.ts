import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// Choices Ahead: an open choice shows what depends on it, and the evidence behind each idea in pencil.
test('Choices Ahead opens a choice to what depends on it and the evidence for each idea', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const eli = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Cyrus Hale' } })).json();
  const key = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'clue', title: 'The Brass Key' } })).json();
  await request.post(`/api/projects/${pid}/links`, { headers: H, data: { fromId: eli.id, toId: key.id, relation: 'knows' } });
  await request.post(`/api/elements/${eli.id}/statements`, { headers: H, data: { field: 'private_identity', value: 'He heard the mayday the night Eli drowned and did not launch the boat.', status: 'developing' } });
  await request.post(`/api/elements/${eli.id}/statements`, { headers: H, data: { field: 'private_identity', value: 'He was drinking on duty that night.', status: 'developing' } });
  const ch = await (await request.post(`/api/projects/${pid}/chapters`, { headers: H, data: { title: 'Fog Week' } })).json();
  await request.post(`/api/chapters/${ch.id}/scenes`, { headers: H, data: { title: 'The empty boat', text: 'Cyrus would not speak of the radio, or of the mayday, or of the water that night.' } });

  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: /^Choices Ahead/ }).click();
  await page.getByRole('tab', { name: /Possibilities/ }).first().click();
  await page.getByRole('button', { name: 'What Depends on It, and the Evidence' }).first().click();
  const sheet = page.locator('.choice-detail');
  await expect(sheet).toContainText('Cyrus Hale knows The Brass Key');
  await expect(sheet).toContainText('The empty boat');
  await expect(sheet).toContainText('He heard the mayday the night Eli drowned');
  await expect(sheet.locator('.choice-options > li').first()).toContainText('Your pages already lean toward it');
  await expect(sheet.locator('.choice-options > li').nth(1)).toContainText('Nothing on your pages leans toward it yet');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/choices-ahead.png` }); }
});
