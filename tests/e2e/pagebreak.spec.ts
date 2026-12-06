import { test, expect } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// Start a New Page Here: Ctrl+Enter or a right-click puts a page break in; Remove takes it out.
test('a page break starts a new page, is saved, and can be removed', async ({ page, request }) => {
  await newNovel(page, 'Gull Point, Page Breaks');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, Page Breaks').id;
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('Marisol closed the logbook. Twelve years of weather, in her father’s hand and then her own.');
  await page.keyboard.press('Control+Enter');
  await page.keyboard.insertText('The harbor ledger was older, and heavier, and one page of it had been cut out close to the spine.');
  await expect(page.locator('.page-break')).toHaveCount(1);
  await expect(page.locator('.page-break')).toContainText('A New Page Starts Here');
  await waitSaved(page);
  const saved = async () => {
    const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
    const ids = o.chapters.flatMap((c: any) => c.scenes.map((s: any) => s.id));
    const docs = await Promise.all(ids.map(async (id: string) => JSON.stringify(await (await request.get(`/api/scenes/${id}`, { headers: H })).json())));
    return docs.some((d) => d.includes("pageBreak"));
  };
  await expect.poll(saved, { timeout: 30_000 }).toBe(true);
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/page-break.png` }); }
  await page.locator('.page-break-remove').click();
  await expect(page.locator('.page-break')).toHaveCount(0);
  // Right-click with nothing chosen offers it too.
  await editor(page).click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Start a New Page Here/ }).click();
  await expect(page.locator('.page-break')).toHaveCount(1);
});
