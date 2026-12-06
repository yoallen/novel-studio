import { test, expect, APIRequestContext } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';

const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
async function pidOf(request: APIRequestContext, title: string) {
  const list = await (await request.get('/api/projects', { headers: H })).json();
  return list.find((p: any) => p.title === title).id as string;
}
const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Two measures, kept apart: The Living Mosaic (what she has built in the story) and the push below
// (only how far into the push's word goal). Your Book Map is gone: it asked every writer to follow one beat sheet.
test('Where Was I? leads to The Living Mosaic, and the push stays on its own line', async ({ page, request }) => {
  await newNovel(page, 'Shape One');
  const pid = await pidOf(request, 'Shape One');
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { push: { name: 'Nothing Push', start: day(-1), end: day(28), words: 100 } } });
  const el = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol' } })).json();
  await request.post(`/api/elements/${el.id}/statements`, { headers: H, data: { field: 'want', value: 'The truth about the boat', status: 'established' } });
  await request.post(`/api/elements/${el.id}/statements`, { headers: H, data: { field: 'fear', value: 'The lamp going dark', status: 'developing' } });
  await page.reload();
  await heroWrite(page).click();
  await editor(page).click();
  await page.keyboard.type(Array.from({ length: 40 }, (_, i) => `w${i}`).join(' ') + '.');
  await waitSaved(page);
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: /Where was I/i }).click();
  await expect(page.locator('.book-map svg')).toHaveCount(0);
  await expect(page.locator('.mosaic-line')).toContainText(/Your mosaic grew by \d+ pieces? today/);

  // The push: 40 of 100, on its own line, with no beat on it.
  const push = page.getByRole('img', { name: /^Nothing Push: 40 of 100 words/i });
  await expect(push).toContainText('halfway');
  await expect(push).not.toContainText('Midpoint');

  // The line opens The Living Mosaic: one piece in ink, one in pencil, and a scene with words.
  await page.getByRole('button', { name: 'See Your Story Taking Shape' }).click();
  await expect(page.getByRole('heading', { name: 'Your Story Taking Shape' })).toBeVisible();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOT_DIR}/living-mosaic.png` }); }
  await expect(page.getByRole('list', { name: 'What the Colors Mean' })).toContainText('Characters');
  await expect(page.getByRole('list', { name: 'What the Colors Mean' })).toContainText('Room to Grow');
  const nums = page.getByRole('region', { name: 'Your Story in Numbers' });
  await expect(nums).toContainText('Possibilities');
  await expect(nums).toContainText(/Decisions\s*2/);
  await expect(page.locator('.mosaic-grew')).toContainText('Your Story Grew Today.');
  await page.locator('.mosaic-art rect.piece').nth(1).hover();
  await expect(page.locator('.mosaic-tip')).toContainText('Marisol');
  await page.locator('.mosaic-art rect.piece').nth(1).click();
  await expect(page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Story Brain' })).toHaveAttribute('aria-current', 'page');
});

test('finishing a draft: a button she has to mean, the coach says so for a week, and the shelf remembers', async ({ page, request }) => {
  await newNovel(page, 'Done Book');
  const pid = await pidOf(request, 'Done Book');
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { targetWords: 1000 } });
  await page.reload();
  await heroWrite(page).click();
  await editor(page).click();
  await page.keyboard.insertText('A short draft, finished whenever she says so.');
  await waitSaved(page);
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: /Where was I/i }).click();
  const map = page.locator('.book-map');
  // There from the day the book is made: Story Canon never guesses when a draft is done.
  await map.getByRole('button', { name: 'I Finished This Draft' }).click();
  await expect(map.getByRole('group', { name: 'Finish This Draft' })).toContainText('Mark the first draft of Done Book finished?');
  await map.getByRole('button', { name: 'Not Yet' }).click();
  await expect(map.locator('.finished-note')).toHaveCount(0);
  await map.getByRole('button', { name: 'I Finished This Draft' }).click();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1100 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/finish-confirm.png` }); }
  await map.getByRole('button', { name: "Yes, I'm Finished With This Draft" }).click();
  await expect(map.locator('.finished-note')).toContainText('You finished the first draft of Done Book');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1100 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/finished.png` }); }
  await page.getByRole('tab', { name: /The Shelf/i }).click();
  await expect(page.locator('.ms-say')).toContainText('First draft finished');
});
