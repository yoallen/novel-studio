import { test, expect, Page } from '@playwright/test';
import { TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });
const SHOT = process.env.SHOT_DIR;

test('in the Practice Book: scene and sequel forming in The Living Mosaic, and a character at a glance', async ({ page, request }) => {
  await page.goto('/#t=' + TOKEN);
  await page.getByRole('button', { name: 'Make the Practice Book' }).click();
  await expect(page.getByRole('banner').getByRole('button', { name: 'The Keeper of Gull Point (Practice Book)' })).toBeVisible({ timeout: 15_000 });
  await nav(page).getByRole('button', { name: 'The Living Mosaic' }).click();
  const units = page.getByRole('region', { name: 'Scene and Sequel, as They Form' });
  await expect(units).toContainText('Act One');
  await expect(units.getByRole('button', { name: /The Empty Boat: a scene, Goal, Conflict, Disaster, written/ })).toBeVisible();
  if (SHOT) { await units.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/units.png` }); }
  // A character at a glance; a line opens its field.
  const pid = (await (await request.get('/api/practice', { headers: H })).json()).projectId;
  const cy = (await (await request.get(`/api/projects/${pid}/elements`, { headers: H })).json()).find((e: any) => e.title === 'Cyrus Hale');
  await page.evaluate((id) => sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })), cy.id);
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  const face = page.getByRole('region', { name: 'The Character at a Glance' });
  await expect(face).toContainText('The harbor master');
  if (SHOT) await page.screenshot({ path: `${SHOT}/record-face.png` });
});

test('a clue planted in book 1 pays off in book 2', async ({ page, request }) => {
  await page.goto('/#t=' + TOKEN);
  const one = await (await request.post('/api/projects', { headers: H, data: { title: 'The Keeper of Gull Point' } })).json();
  const two = await (await request.post('/api/projects', { headers: H, data: { title: 'The Harbor Fire' } })).json();
  const ledger = await (await request.post(`/api/projects/${one.id}/elements`, { headers: H, data: { kind: 'object', title: 'The Harbor Ledger' } })).json();
  await request.put(`/api/projects/${one.id}/series`, { headers: H, data: { name: 'The Gull Point Mysteries', number: 1 } });
  await request.put(`/api/projects/${two.id}/series`, { headers: H, data: { name: 'The Gull Point Mysteries', number: 2 } });
  await request.put(`/api/elements/${ledger.id}/planted`, { headers: H, data: { plan: { forBook: 'Book 2', note: 'The missing October 2012 page turns up.' } } });
  await page.evaluate((id) => localStorage.setItem('novel-studio-last-project', id), two.id);
  await page.reload();
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: 'Series Memory' }).click();
  const from = page.getByRole('region', { name: 'From The Keeper of Gull Point' });
  await expect(from).toContainText('Planted for a Later Book');
  await from.getByRole('button', { name: 'It Pays Off in This Book' }).click();
  await expect(from.getByRole('button', { name: 'Paid Off Here (Undo)' })).toBeVisible();
  if (SHOT) await page.screenshot({ path: `${SHOT}/series-plant.png` });
});
