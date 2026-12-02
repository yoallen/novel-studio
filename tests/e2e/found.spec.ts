import { test, expect } from '@playwright/test';
import { newNovel, open, editor, heroWrite, waitSaved, TOKEN } from './helpers';

// Add to Story Brain from the page, and New on your pages (Yolanda, 2026-12-02).
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const shot = (name: string) => (process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/${name}.png` : undefined);
const PAGE = 'Sabrina Sawyer died on a Tuesday, which was rude, because Tuesday was her day off. Marcus found her first. Marcus always found things first; it was the only talent his mother ever praised. He stood in the kitchen doorway and said her name twice, the way you knock on a door you already know is locked. Uncle Ray would want to know. Marcus did not want to be the one who told him.';

test('words on the page go to the Story Brain, and what is new waits beside the page', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await newNovel(page, 'The Found Test');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Found Test').id;
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { foundWhen: 'scene' } });
  await page.reload();
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText(PAGE);
  await waitSaved(page);

  // Choose "Marcus" on the page and add him, without leaving it.
  await page.evaluate(() => {
    const t = document.querySelector('.ProseMirror p')!.firstChild!; const i = t.textContent!.indexOf('Marcus always');
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 6); const s = getSelection()!; s.removeAllRanges(); s.addRange(r);
  });
  await page.waitForTimeout(150);
  await page.keyboard.press('Control+Shift+A');
  const box = page.getByRole('dialog', { name: 'Add to Story Brain' });
  await expect(box).toBeVisible();
  await expect(box.getByText('“Marcus”')).toBeVisible();
  if (shot('f-add')) await page.screenshot({ path: shot('f-add') });
  await box.getByRole('button', { name: 'New character: Marcus' }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByText('Marcus is a new character in your Story Brain.')).toBeVisible();
  const els = await (await request.get(`/api/projects/${pid}/elements`, { headers: H })).json();
  const marcus = els.find((e: any) => e.title === 'Marcus');
  expect(marcus.kind).toBe('character');
  expect(JSON.parse(marcus.attrs_json || '{}').born_in.title).toBeTruthy();

  // Leaving the scene shows what is still new on it.
  await page.getByRole('button', { name: 'Add scene' }).click();
  const found = page.getByRole('complementary', { name: 'New on your pages' });
  await expect(found).toBeVisible({ timeout: 8000 });
  await expect(found.getByText('Uncle Ray')).toBeVisible();
  await expect(found.getByText('Marcus', { exact: true })).toHaveCount(0);
  await expect(found.getByText(/no plan line/)).toBeVisible();
  if (shot('f-found')) await page.screenshot({ path: shot('f-found') });
  await found.getByRole('button', { name: 'Later' }).click();
  await expect(found).toHaveCount(0);

  // It waits on Where was I?, page 2, until she goes through it.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: /Where was I/ }).click();
  await page.getByRole('tab', { name: /Loose ends|Still open/ }).click();
  const list = page.locator('.where-found');
  await expect(list.getByText('Uncle Ray')).toBeVisible();
  if (shot('f-where')) { await list.scrollIntoViewIfNeeded(); await page.screenshot({ path: shot('f-where') }); }
  await expect(list.getByText('Sabrina Sawyer')).toBeVisible();
  await list.locator('li', { hasText: 'Uncle Ray' }).getByRole('button', { name: 'Not a name' }).click();
  await expect(list.getByText('Uncle Ray')).toHaveCount(0);

  // The choice of when, on page 3 of Settings, remembers what she picked.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Writing/ }).click();
  const when = page.getByRole('radiogroup', { name: 'When to show what was found' });
  await expect(when.getByLabel('At the end of each scene')).toBeChecked();
  if (shot('f-settings')) { await when.scrollIntoViewIfNeeded(); await page.screenshot({ path: shot('f-settings') }); }
});
