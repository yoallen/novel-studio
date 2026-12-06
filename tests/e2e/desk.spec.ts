import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// The Editor's Desk: off the menu until she opens it; Plot Holes asks, and only the open question shows its actions.
test("The Editor's Desk opens from Settings, asks about plot holes, and quiets a question she answers", async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  await expect(nav(page).getByRole('button', { name: "The Editor's Desk" })).toHaveCount(0);
  const list = await (await request.get('/api/projects', { headers: H })).json();
  const pid = list.find((p: any) => p.title === 'The Keeper of Gull Point').id;
  await request.post(`/api/projects/${pid}/structure/save-the-cat`, { headers: H, data: {} });
  const board = await (await request.get(`/api/projects/${pid}/board`, { headers: H })).json();
  const beat = (k: string) => board.rows.flatMap((r: any) => r.beats).find((b: any) => b.key === k).id;
  const card = await (await request.post(`/api/projects/${pid}/cards`, { headers: H, data: { title: 'The stair', beatId: beat('setup') } })).json();
  const key = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'clue', title: 'The Brass Key' } })).json();
  await request.post(`/api/elements/${key.id}/statements`, { headers: H, data: { field: 'significant', value: 'Yes', status: 'established' } });
  await request.post(`/api/projects/${pid}/links`, { headers: H, data: { fromId: card.id, toId: key.id, relation: 'plants' } });

  // Open the Desk in Settings, page 3.
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Writing/ }).first().click();
  await page.getByLabel("Open The Editor's Desk").check();
  await expect(page.getByLabel(/Show Plot Holes on Where Was I/)).toBeChecked();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect(nav(page).getByRole('button', { name: "The Editor's Desk" })).toBeVisible();

  // Where Was I? counts the question.
  await nav(page).getByRole('button', { name: /Where Was I/ }).click();
  await expect(page.locator('.holes-line')).toContainText("one question waits at The Editor's Desk");

  await nav(page).getByRole('button', { name: "The Editor's Desk" }).click();
  await expect(page.getByRole('heading', { name: "The Editor's Desk", level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Promises Not Kept' })).toBeVisible();
  const q = page.locator('.hole').first();
  await expect(q).toContainText('The Brass Key');
  await expect(q).toContainText('A Setup With No Payoff');
  await expect(q.getByRole('button', { name: "It's Intentional" })).toBeVisible();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/desk-plot-holes.png` }); }
  await q.getByRole('button', { name: 'Not Now' }).click();
  await expect(page.getByRole('button', { name: 'One question set aside for now' })).toBeVisible();
  await page.getByRole('button', { name: 'One question set aside for now' }).click();
  await page.getByRole('button', { name: 'Bring It Back' }).click();
  await expect(page.locator('.hole')).toHaveCount(1);
  await page.locator('.hole').first().getByRole('button', { name: "It's Intentional" }).click();
  await expect(page.getByText('Nothing to ask right now.')).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/desk-clear.png` });
});

// Self-Editing: her own words counted on the Desk; a word opens the page with that word selected.
test("Self-Editing counts her habits and shows a word on the page", async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const list = await (await request.get('/api/projects', { headers: H })).json();
  const pid = list.find((p: any) => p.title === 'The Keeper of Gull Point').id;
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { editorsDesk: { open: true, plotHoles: true, onHome: true, selfEdit: true } } });
  const ch = await (await request.post(`/api/projects/${pid}/chapters`, { headers: H, data: { title: 'Fog Week' } })).json();
  await request.post(`/api/chapters/${ch.id}/scenes`, { headers: H, data: { title: 'The Stair', text: 'She just climbed slowly. There was a lamp. She was really tired, and she just kept going.\n\nThe lamp, the lamp, the old lamp hung there quietly.' } });
  await page.reload();
  await nav(page).getByRole('button', { name: "The Editor's Desk" }).click();
  await page.getByRole('button', { name: 'Self-Editing' }).click();
  const adverbs = page.getByRole('region', { name: 'Adverbs' });
  await expect(adverbs.getByRole('heading')).toContainText('in every 1,000 words');
  await expect(page.getByRole('region', { name: 'Weak Verbs' })).toContainText('There Was, It Was');
  await expect(page.getByRole('region', { name: 'Repeated Words' })).toContainText('lamp');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/desk-self-editing.png`, fullPage: false }); }
  const watch = page.getByRole('region', { name: 'Your Watch Words' });
  await watch.getByRole('button', { name: /Where They Gather/ }).click();
  await watch.getByRole('button', { name: /^just/ }).click();
  await expect(page.locator('.ProseMirror')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('just');
});
