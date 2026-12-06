import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// The turn, with depth: a scene that keeps its sign can still go deeper, and the card can tell, if she says how deep.
test('the scene card tells a scene that went deeper from one that held still, and the choice stays hers', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const card = await (await request.post(`/api/projects/${pid}/cards`, { headers: H, data: { title: 'The logbook' } })).json();
  for (const [field, value] of [['stake', "Marisol's trust in Cyrus Hale"], ['value_start', 'Trust in Cyrus -'], ['value_end', 'Trust in Cyrus -']])
    await request.post(`/api/elements/${card.id}/statements`, { headers: H, data: { field, value, status: 'developing' } });
  await page.evaluate((id) => sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })), card.id);
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  const note = page.getByRole('complementary', { name: "A Thought About This Scene's Turn" });
  await expect(note).toContainText('Both values are minus. How deep does each one stand?');
  await expect(note.getByRole('button', { name: 'Choose the Depths' })).toBeVisible();
  const face = page.getByRole('region', { name: 'The Scene at a Glance' });
  await face.locator('#depth-start').selectOption('The Contrary');
  await face.locator('#depth-end').selectOption('The Contradictory');
  await expect(note).toContainText('The Contrary to The Contradictory. Same side, and further down.');
  await expect(note.getByRole('button', { name: 'Change the Ending Value' })).toBeVisible();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await face.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/turn-deeper-face.png` }); await note.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/turn-deeper-note.png` }); }
  await note.getByRole('button', { name: 'Keep This Turn' }).click();
  await expect(page.getByText('You kept this turn as it is.')).toBeVisible();
  // Change a depth, and the note comes back: now it held still.
  await face.locator('#depth-end').selectOption('The Contrary');
  await expect(note).toContainText("What if Marisol's trust in Cyrus Hale stood somewhere new by the end?");
  await expect(note.getByRole('button', { name: 'It Holds Still on Purpose' })).toBeVisible();
  await note.getByRole('button', { name: 'Change the Ending Value' }).click();
  await expect(page.locator('#field-value_end textarea, #field-value_end input').first()).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/turn-still-change.png` });
});
