import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });
// A tiny real picture: one pixel, as a PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

// The Style Sheet, This Book's Words from the spelling menu, and the Mood Board.
test('the style sheet and the spelling menu teach the book its words; Self-Editing finds a broken rule; the mood board ties a picture to a record', async ({ page, request }) => {
  // The desktop's spelling check, stood in for: it does not know "Birdie".
  await page.addInitScript(() => {
    const learned = new Set<string>();
    (window as any).storyCanon = { spell: { isMisspelled: (w: string) => w === 'Birdie' && !learned.has(w), suggestions: () => ['Birdied', 'Birder'], learn: async (ws: string[]) => { ws.forEach((w) => learned.add(w)); }, forget: async (ws: string[]) => { ws.forEach((w) => learned.delete(w)); } } };
  });
  await newNovel(page, 'Gull Point, The Style Sheet');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, The Style Sheet').id;
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('Cyrus called her Birdie. She climbed the Gull Point lighthouse in the grey fog.');
  await waitSaved(page);
  // Right-click the word the spelling check does not know.
  const box = await editor(page).locator('p', { hasText: 'Birdie' }).first().boundingBox();
  const birdie = await page.evaluate(() => { const r = document.createRange(); const p = [...document.querySelectorAll('.ProseMirror p')].find((x) => x.textContent!.includes('Birdie'))!; const t = p.firstChild!; const i = t.textContent!.indexOf('Birdie'); r.setStart(t, i + 2); r.setEnd(t, i + 3); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  expect(box).toBeTruthy();
  await page.mouse.click(birdie.x, birdie.y, { button: 'right' });
  const menu = page.getByRole('menu', { name: 'On the Page' });
  await expect(menu).toContainText('"Birdie" is not in the spelling list.');
  await expect(menu.getByRole('menuitem', { name: 'Birdied' })).toBeVisible();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/spelling-menu.png` }); }
  await menu.getByRole('menuitem', { name: "Add to This Book's Words" }).click();
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).bookWords).toEqual(['Birdie']);
  // The Style Sheet, in the Story Brain.
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: 'Style Sheet', exact: true }).click();
  const add = page.getByRole('form', { name: 'Add a Word' });
  await add.getByLabel('Word, As This Book Writes It').fill('Gull Point Light');
  await add.getByLabel('The Rule (Optional)').fill('Always capitalized');
  await add.getByLabel('Never Written As (Optional, Separated by Commas)').fill('Gull Point lighthouse');
  await add.getByRole('button', { name: 'Add to the Style Sheet' }).click();
  await expect(page.getByRole('table')).toContainText('Gull Point Light');
  await add.getByLabel('Word, As This Book Writes It').fill('gray');
  await add.getByLabel('The Rule (Optional)').fill('Not "grey" anywhere in the book');
  await add.getByLabel('Never Written As (Optional, Separated by Commas)').fill('grey');
  await add.getByRole('button', { name: 'Add to the Style Sheet' }).click();
  await expect(page.getByRole('table')).toContainText('Gull Point Light');
  await expect(page.getByRole('region', { name: "This Book's Words" })).toContainText('Birdie');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/style-sheet.png` });
  const se = await (await request.get(`/api/projects/${pid}/self-edit`, { headers: H })).json();
  expect(se.checks.find((c: any) => c.key === 'style').top.map((t: any) => t.label).sort()).toEqual(['Gull Point Light', 'gray']);
  // The Mood Board: a link, and a picture tied to Marisol.
  const marisol = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol Vega' } })).json();
  await page.getByRole('button', { name: 'Mood Board', exact: true }).click();
  await page.getByLabel('A Link').fill('https://example.org/lighthouse-logbooks');
  await page.getByLabel('What the Link Is').fill('Lighthouse keepers’ logbooks');
  await page.getByRole('button', { name: 'Add the Link' }).click();
  await page.locator('.mood-choose input[type=file]').setInputFiles({ name: 'Marisol.png', mimeType: 'image/png', buffer: PNG });
  const pic = page.locator('.mood-item.picture').first();
  await expect(pic).toBeVisible();
  await pic.getByLabel('Tied To').selectOption({ label: 'Marisol Vega' });
  await expect(pic.getByRole('button', { name: 'Open Marisol Vega' })).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/mood-board.png` });
  await pic.getByRole('button', { name: 'Open Marisol Vega' }).click();
  await expect(page.getByRole('region', { name: 'From the Mood Board' }).locator('img')).toHaveCount(1);
});
