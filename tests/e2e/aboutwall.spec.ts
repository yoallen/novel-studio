import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// About, under Help and at the foot of the Library: name, version, build, edition and what is new.
// The Wall Display: a few big numbers for across the room.
test('About shows the version and edition; the Wall Display shows big numbers and leaves with Escape', async ({ page, request }) => {
  await newNovel(page, 'Gull Point, On the Wall');
  await nav(page).getByRole('button', { name: 'Help' }).click();
  await page.getByRole('button', { name: /^About (Story Canon|Mosaic & Ink)$/ }).click();
  const about = page.getByRole('dialog', { name: /^About / });
  await expect(about).toContainText('Version');
  await expect(about).toContainText(/Built/);
  await expect(about).toContainText(/Sounding Board/);
  await about.getByRole('button', { name: "What's New" }).click();
  await expect(about.getByRole('region', { name: "What's New" })).toContainText('Read It Back has a second way to read, As a Book');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/about.png` }); }
  await about.getByRole('button', { name: 'Close' }).click();
  await expect(about).toHaveCount(0);
  // The Wall Display, from Where Was I?
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, On the Wall').id;
  const wall = await (await request.get(`/api/projects/${pid}/wall`, { headers: H })).json();
  expect(wall).toMatchObject({ title: 'Gull Point, On the Wall', streak: expect.any(Number), inInk: expect.any(Number) });
  await nav(page).getByRole('button', { name: /Where Was I/ }).click();
  await page.getByRole('button', { name: 'The Wall Display' }).click();
  const w = page.getByRole('dialog', { name: 'The Wall Display' });
  await expect(w.getByRole('heading', { name: 'Gull Point, On the Wall' })).toBeVisible();
  await expect(w).toContainText('days in a row');
  if (process.env.SHOT_DIR) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOT_DIR}/wall.png` }); }
  await page.keyboard.press('ArrowRight');
  await expect(w).toContainText('words in the book');
  await page.keyboard.press('Escape');
  await expect(w).toHaveCount(0);
});
