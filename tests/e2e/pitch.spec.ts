import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// The Pitch Kit: she writes the pieces; the kit keeps them in step with the story.
test('The Pitch Kit saves her logline into the Story World and says when the story has moved on', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  await nav(page).getByRole('button', { name: 'The Pitch Kit' }).click();
  await expect(page.getByRole('heading', { name: 'The Pitch Kit', level: 1 })).toBeVisible();
  await page.getByRole('textbox', { name: 'The Logline' }).fill('A lighthouse keeper who has never left her island must let a stranger in to learn who sent the boat.');
  await expect(page.locator('.pitch-count').first()).toContainText('17 words');
  await expect(page.locator('.pitch-count').first()).toContainText('Short of the usual 20 to 50 words.');
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/pitch`, { headers: H })).json()).pieces[0].text).toMatch(/^A lighthouse keeper/);
  await page.getByRole('textbox', { name: 'The Blurb' }).fill('Marisol Vega has kept the Gull Point light alone for twelve years. Then an empty boat washes onto her rocks.');
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/pitch`, { headers: H })).json()).pieces[2].text).toMatch(/^Marisol/);
  await page.waitForTimeout(20);
  await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'storyline', title: "Cyrus's debt" } });
  await nav(page).getByRole('button', { name: 'Where Was I?' }).click();
  await nav(page).getByRole('button', { name: 'The Pitch Kit' }).click();
  const blurb = page.getByRole('region', { name: 'The Blurb' });
  await expect(blurb.getByRole('note')).toContainText("A new storyline: Cyrus's debt.");
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await blurb.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/pitch-kit.png` }); }
  await blurb.getByRole('button', { name: 'It Still Holds' }).click();
  await expect(blurb.getByRole('note')).toHaveCount(0);
});
