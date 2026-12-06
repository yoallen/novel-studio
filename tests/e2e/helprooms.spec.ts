import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN, editor, heroWrite, waitSaved } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });
const shot = async (p: Page, name: string) => { if (process.env.SHOT_DIR) { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); } };

// The Dictionary and Thesaurus, Remind Me in every room, and Common Things You Can Do Here with its How To view.
test('look up a word beside the page; Remind Me answers in the Story Brain; a How To lesson shows the real button', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await newNovel(page, 'Gull Point, Help in Every Room');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, Help in Every Room').id;
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('The tide came in under the light.');
  await waitSaved(page);
  // Dictionary and Thesaurus.
  await page.getByRole('button', { name: 'Dictionary and Thesaurus' }).click();
  const words = page.getByRole('complementary', { name: 'Dictionary and Thesaurus' });
  await words.getByLabel('A Word to Look Up').fill('tides');
  await words.getByRole('button', { name: 'Look Up', exact: true }).click();
  await expect(words.getByRole('region', { name: 'Meanings of tide' })).toContainText('Noun');
  await expect(words).toContainText('From WordNet 3.1');
  await shot(page, 'dictionary');
  await words.getByRole('button', { name: 'Tip of My Tongue' }).click();
  await words.getByLabel('What the Word Means').fill('tower light ships');
  await words.getByRole('button', { name: 'Find It' }).click();
  await expect(words.getByRole('button', { name: 'beacon' }).first()).toBeVisible();
  // Right-click Look Up on the page.
  const at = await page.evaluate(() => { const p = [...document.querySelectorAll('.ProseMirror p')].find((x) => x.textContent!.includes('tide'))!; const t = p.firstChild!; const r = document.createRange(); const i = t.textContent!.indexOf('tide'); r.setStart(t, i + 1); r.setEnd(t, i + 2); const b = r.getBoundingClientRect(); return { x: b.x + 2, y: b.y + b.height / 2 }; });
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.getByRole('menuitem', { name: /Look Up "tide"/ }).click();
  await expect(words.getByRole('region', { name: 'Meanings of tide' })).toBeVisible();
  // Common Things in the Writing Room, a lesson, and Show Me.
  await page.locator('.common-things summary').first().click();
  await page.getByRole('button', { name: 'Start a New Chapter' }).click();
  await expect(page.getByRole('heading', { name: 'Start a New Chapter', level: 1 })).toBeVisible();
  await shot(page, 'howto');
  await page.getByRole('button', { name: 'Show Me in the Room' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Here it is.' })).toBeVisible();
  await shot(page, 'show-me');
  // Remind Me in the Story Brain: Who Goes by What Name?
  const marisol = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol Vega' } })).json();
  const cyrus = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Cyrus Hale' } })).json();
  await request.put(`/api/elements/${marisol.id}/also-called`, { headers: H, data: { list: [{ name: 'Birdie', whoId: cyrus.id, how: 'Only him, since she was a girl' }] } });
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('navigation', { name: 'Remind Me, in the Story Brain' }).getByRole('button', { name: 'Who Goes by What Name?' }).click();
  const peek = page.getByRole('complementary', { name: 'Remind Me' });
  await expect(peek).toContainText('Birdie, by Cyrus Hale: Only him, since she was a girl');
  await expect(peek).toContainText('From Also Called');
  await shot(page, 'remind-room');
  await peek.getByRole('button', { name: 'Hide Where Answers Come From' }).or(peek.getByRole('button', { name: 'All Reminders' })).first().click();
  await page.keyboard.press('Escape');
  await expect(peek).toHaveCount(0);
  // Narrative Zoom has its own Remind Me and Common Things.
  await nav(page).getByRole('button', { name: 'Narrative Zoom' }).click();
  await expect(page.getByRole('navigation', { name: 'Remind Me, in Narrative Zoom' }).getByRole('button', { name: 'When Is This?' })).toBeVisible();
});

test('High Beam shows the road ahead, then dips back; the panel beside the page can be widened', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await newNovel(page, 'Gull Point, High Beam');
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('The lamp at dusk.');
  await page.getByRole('button', { name: 'High Beam', exact: true }).click();
  const beam = page.getByRole('complementary', { name: 'High Beam' });
  await expect(beam).toContainText('What Comes Next in My Plan?');
  if (process.env.SHOT_DIR) { await page.waitForTimeout(350); await page.screenshot({ path: `${process.env.SHOT_DIR}/high-beam.png` }); }
  await beam.getByRole('button', { name: 'Dip Back to the Page' }).click();
  await expect(beam).toHaveCount(0);
  const panel = page.locator('.desk > .panel').first();
  const before = (await panel.boundingBox())!;
  await page.mouse.move(before.x + 3, before.y + 200); await page.mouse.down(); await page.mouse.move(before.x - 120, before.y + 200, { steps: 5 }); await page.mouse.up();
  await expect.poll(async () => Math.round((await panel.boundingBox())!.width)).toBeGreaterThan(Math.round(before.width) + 80);
});
