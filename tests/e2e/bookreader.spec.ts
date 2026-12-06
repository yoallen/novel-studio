import { test, expect } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// Read It Back, as a book: the chapter's 250-word pages side by side, numbered, turned with buttons or arrows.
test('reads the chapter as a book, two pages at a time, and turns the page', async ({ page, request }) => {
  await newNovel(page, 'Gull Point, As a Book');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, As a Book').id;
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('The boat came in on the morning tide with nobody in it.');
  await page.keyboard.press('Enter');
  const para = 'Marisol watched it from the gallery of the light, one hand on the rail, the other on Eli’s brass compass in her pocket, and counted the stairs down in her head before she took them.';
  for (let i = 0; i < 24; i++) { await page.keyboard.insertText(para); await page.keyboard.press('Enter'); }
  await waitSaved(page);
  const words = async () => {
    const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
    const id = o.chapters[0].scenes[0].id;
    return (await (await request.get(`/api/projects/${pid}/book-pages?scene=${id}`, { headers: H })).json()).pages.length;
  };
  await expect.poll(words, { timeout: 30_000 }).toBeGreaterThan(2);
  await page.getByRole('button', { name: 'Read It Back' }).click();
  await page.getByRole('button', { name: 'As a Book', exact: true }).click();
  const book = page.getByRole('dialog', { name: 'Read It Back, As a Book' });
  await expect(book).toBeVisible();
  await expect(book.locator('.book-chapter')).toContainText('Chapter 1');
  await expect(book.locator('.book-page.left')).toContainText('The boat came in on the morning tide');
  await expect(book.locator('.book-controls')).toContainText(/pages 1 and 2 of \d+/);
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOT_DIR}/book-reader.png` }); }
  await book.getByRole('button', { name: 'Turn the Page' }).click();
  await expect(book.locator('.book-controls')).toContainText(/page(s)? 3/);
  await expect(book.locator('.book-chapter')).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await expect(book.locator('.book-controls')).toContainText(/pages 1 and 2/);
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.SHOT_DIR}/book-reader-narrow.png` }); }
  await page.keyboard.press('Escape');
  await expect(book).toHaveCount(0);
});
