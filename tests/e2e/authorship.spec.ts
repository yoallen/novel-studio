import { test, expect, APIRequestContext } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';

const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
async function pidOf(request: APIRequestContext, title: string) {
  const list = await (await request.get('/api/projects', { headers: H })).json();
  return list.find((p: any) => p.title === title).id as string;
}

// The Authorship Record: typed words apart from pasted ones, This Was Mine, and a report she can choose to send.
test('the Authorship Record keeps pasted words apart until she says they were hers, and makes a report', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = await pidOf(request, 'The Keeper of Gull Point');
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { authorName: 'Yolanda Allen' } });
  await page.reload();
  await heroWrite(page).click(); await editor(page).click();
  await page.locator('.ProseMirror').evaluate((el, text) => {
    const dt = new DataTransfer(); dt.setData('text/plain', text);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, Array.from({ length: 300 }, (_, i) => `p${i}`).join(' ') + '. ');
  await page.keyboard.insertText(Array.from({ length: 120 }, (_, i) => `w${i}`).join(' ') + '.'); await waitSaved(page);

  // From Import and Export.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Import and Export' }).click();
  await page.getByRole('button', { name: 'The Authorship Record' }).click();
  await expect(page.getByRole('heading', { name: 'The Authorship Record', level: 1 })).toBeVisible();
  const stat = (label: string) => page.locator('.auth-stat').filter({ hasText: label }).locator('.auth-num');
  await expect(stat('words written by you')).toHaveText('120');
  await expect(stat('words pasted or brought in')).toHaveText('300');
  await expect(stat('days of writing')).toHaveText('1');
  const piece = page.locator('.auth-piece').first();
  await expect(piece).toContainText('300 words');
  await expect(piece).toContainText('Pasted');
  await expect(piece).toContainText(/\d{1,2}:\d{2} (a\.m\.|p\.m\.)/);
  await piece.getByLabel('Where It Came From').fill('My phone notes, summer 2025');
  await piece.getByLabel('Where It Came From').blur();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1100 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/authorship.png`, fullPage: false }); }
  await piece.getByLabel('This Was Mine').check();
  await expect(stat('words written by you')).toHaveText('420');
  await expect(stat('words pasted or brought in')).toHaveText('0');
  await expect(page.getByText('300 of them pasted or imported, and marked as yours')).toBeVisible();
  // It counts toward her daily words too.
  const tz = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/progress?tz=${encodeURIComponent(tz)}`, { headers: H })).json()).todayWords).toBe(420);
  await expect(page.locator('.auth-piece').first().getByLabel('Where It Came From')).toHaveValue('My phone notes, summer 2025');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/authorship-mine.png` });

  // The report: a PDF, with none of her words in it.
  const made = await (await request.post(`/api/projects/${pid}/authorship/report`, { headers: H, data: {} })).json();
  expect(made.filename).toMatch(/^The Keeper of Gull Point - Authorship Record - \d{4}-\d{2}-\d{2}\.pdf$/);
  expect(Buffer.from(made.data, 'base64').subarray(0, 4).toString()).toBe('%PDF');

  // And from Story Trail.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Story Trail' }).click();
  await page.getByRole('button', { name: 'The Authorship Record' }).click();
  await expect(page.getByRole('heading', { name: 'The Authorship Record', level: 1 })).toBeVisible();
  await page.setViewportSize({ width: 720, height: 1000 });
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/authorship-narrow.png`, fullPage: true });
});
