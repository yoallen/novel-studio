import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// The Research Room, in the web preview: its promise, the writer's own search engine, Trusted Sources, and a way back.
// The walled-off browser itself runs only in the desktop program.
test('the Research Room: her search engine, trusted sources pinned to a book, and back to the page', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await request.put('/api/research/prefs', { headers: H, data: { engine: null } });
  await newNovel(page, 'Gull Point, Research');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, Research').id;
  await nav(page).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'The Research Room', level: 1 })).toBeVisible();
  await expect(page.getByText('Nothing you sign into here is kept.')).toBeVisible();
  const engines = page.getByRole('region', { name: 'Your Search Engine' });
  await expect(engines).toContainText('Google');
  await expect(engines).toContainText('AI answers');
  await request.post(`/api/projects/${pid}/trusted-sources`, { headers: H, data: { name: 'Coast Guard History: Lighthouses', url: 'https://www.history.uscg.mil/lighthouses', why: 'Primary records of keepers' } });
  await engines.getByRole('button', { name: 'DuckDuckGo' }).click();
  await expect(engines).toHaveCount(0);
  await expect(page.getByLabel('Search or Address')).toHaveAttribute('placeholder', /Search with DuckDuckGo/);
  await page.getByRole('button', { name: 'Back to The Writing Room' }).click();
  await nav(page).getByRole('button', { name: 'The Research Room' }).click();
  await expect(page.getByRole('region', { name: 'Trusted Sources' })).toContainText('Coast Guard History: Lighthouses');
  if (process.env.SHOT_DIR) { await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.SHOT_DIR}/research.png` }); }
  const url = (await (await request.get('/api/research/search-url?q=keeper%20logbooks', { headers: H })).json()).url;
  expect(url).toBe('https://duckduckgo.com/?q=keeper%20logbooks');
  const clip = await (await request.post(`/api/projects/${pid}/clips`, { headers: H, data: { text: 'Keepers logged every vessel that passed.', title: 'Keepers and Their Logs', url: 'https://www.history.uscg.mil/lighthouses/logs' } })).json();
  expect(clip.title).toContain('Keepers logged');
});
