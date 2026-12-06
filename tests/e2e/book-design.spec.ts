import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

const PARAS = [
  'The lamp at Gull Point had been lit every night for twelve years, and Marisol had stopped counting the nights she climbed its hundred and twelve stairs. She told herself it was for the ships. The town told itself something else.',
  '“Morning, Birdie,” Cyrus Hale said from the door of the harbor office, the way he had said it every morning since she was six, as if the words were a rope he could throw her.',
  'Marisol nodded and kept walking. Eli’s brass compass was warm in her coat pocket. She had kept it on the lamp-room windowsill for twelve years, and she did not know why she had brought it down today.',
  'Below the cliffs the water turned from slate to pewter. A gull hung on the wind, not moving, as though someone had pinned it to the sky and gone in for supper.',
];
const text = (n: number) => Array.from({ length: n }, (_, i) => PARAS[i % 4]).join('\n\n');

// Book Design: the book as it will print, from her choices; the manuscript itself is never touched.
test('Book Design shows the printed book, changes with a muse and an ink, and makes the PDF and the e-book', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const list = await (await request.get('/api/projects', { headers: H })).json();
  const pid = list.find((p: any) => p.title === 'The Keeper of Gull Point').id;
  for (const t of ['The Brass Key', 'The Lamp Room', 'What the Tide Keeps']) {
    const ch = await (await request.post(`/api/projects/${pid}/chapters`, { headers: H, data: { title: t } })).json();
    await request.post(`/api/chapters/${ch.id}/scenes`, { headers: H, data: { title: 'One', text: text(8) } });
    await request.post(`/api/chapters/${ch.id}/scenes`, { headers: H, data: { title: 'Two', text: text(6) } });
  }
  const before = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  await nav(page).getByRole('button', { name: 'Book Design' }).click();
  await expect(page.getByRole('heading', { name: 'Book Design', level: 1 })).toBeVisible();
  await expect(page.locator('.bd-status')).toContainText(/Clio in Iron Gall\. Pages? \d/);
  await expect(page.locator('svg.bd-page').first()).toBeVisible();
  await expect(page.locator('svg.bd-page text').first()).toBeVisible();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOT_DIR}/book-design-clio.png` }); }

  await page.getByRole('radio', { name: /Erato/ }).click();
  await page.getByRole('radio', { name: 'Indigo' }).click();
  await expect(page.locator('.bd-status')).toContainText('Erato in Indigo');
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).bookDesign?.muse).toBe('erato');

  // A choice opens its list, and picking one closes it.
  await page.getByRole('button', { name: /6 x 9 inches/ }).click();
  await page.getByRole('radio', { name: /5\.5 x 8\.5 inches/ }).click();
  await expect(page.getByRole('button', { name: /5\.5 x 8\.5 inches, digest/ })).toBeVisible();

  // Front matter: a dedication appears on its own page.
  await page.getByRole('button', { name: /Title page, copyright/ }).click();
  await page.getByLabel('Dedication').fill('For my grandchildren');
  await expect(page.getByRole('button', { name: /dedication/ })).toBeVisible();

  // See Every Page walks the book a spread at a time.
  await page.getByRole('button', { name: 'See Every Page' }).click();
  await page.getByRole('combobox').selectOption({ label: 'Chapter 3: The Lamp Room' });
  await expect(page.locator('.bd-status')).toContainText('Pages');
  if (process.env.SHOT_DIR) { await page.getByRole('button', { name: /dedication/ }).click(); await page.locator('.book-design').evaluate((e) => e.parentElement!.scrollTop = 0); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOT_DIR}/book-design-erato.png` }); }

  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).bookDesign?.trim).toBe('5.5x8.5');
  const pdf = await (await request.post(`/api/projects/${pid}/book-design/make`, { headers: H, data: { format: 'pdf' } })).json();
  expect(pdf.filename).toMatch(/Print, 5\.5 x 8\.5 - .*\.pdf$/);
  expect(Buffer.from(pdf.data, 'base64').subarray(0, 5).toString()).toBe('%PDF-');
  const epub = await (await request.post(`/api/projects/${pid}/book-design/make`, { headers: H, data: { format: 'epub' } })).json();
  expect(epub.filename).toMatch(/E-book - .*\.epub$/);

  // The manuscript is exactly as she wrote it.
  const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  expect(o).toEqual(before);
});
