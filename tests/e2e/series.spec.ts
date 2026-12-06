import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// Series Memory: the second book knows the first, and brings in who it needs.
test('Series Memory shows what the book before knows, and brings a character in', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const all = async () => (await (await request.get('/api/projects', { headers: H })).json());
  const one = (await all()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const m = await (await request.post(`/api/projects/${one}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol' } })).json();
  await request.post(`/api/elements/${m.id}/statements`, { headers: H, data: { field: 'wound', value: 'Her brother drowned.', status: 'established' } });
  await request.post(`/api/projects/${one}/elements`, { headers: H, data: { kind: 'question', title: 'Who lit the lamp the night Eli drowned?' } });
  await request.put(`/api/projects/${one}/series`, { headers: H, data: { name: 'The Gull Point Mysteries', number: 1 } });
  const two = await (await request.post('/api/projects', { headers: H, data: { title: 'The Harbor Fire' } })).json();
  await page.evaluate((id) => localStorage.setItem('novel-studio-last-project', id), two.id);
  await page.reload();
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: 'Series Memory' }).click();
  await page.getByLabel('Series Name').fill('The Gull Point Mysteries');
  await page.getByLabel('Book Number').fill('2');
  await page.getByRole('button', { name: 'Save the Series' }).click();
  const from = page.getByRole('region', { name: 'From The Keeper of Gull Point' });
  await expect(from).toContainText('Marisol');
  await expect(from).toContainText('Who lit the lamp the night Eli drowned?');
  await from.getByLabel(/Marisol/).check();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/series-memory.png` }); }
  await from.getByRole('button', { name: 'Bring the Ticked Ones Into This Book' }).click();
  await expect(page.getByRole('status')).toContainText('Brought one record from The Keeper of Gull Point');
  await expect(from).toContainText('already in this book');
});
