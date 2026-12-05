import { test, expect, Page } from '@playwright/test';
import { open, newNovel, editor, waitSaved } from './helpers';

// A contact sheet of every main screen, day and night, for the aesthetic check before a release.
// Runs only when SHOT_DIR is set.
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });
const shot = async (p: Page, name: string) => { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };

test('contact sheet', async ({ page }) => {
  test.skip(!process.env.SHOT_DIR, 'only for the aesthetic check');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await shot(page, '00-library-empty');
  await newNovel(page, 'The Keeper of Gull Point');
  await page.getByRole('button', { name: 'Write' }).first().click();
  await editor(page).click();
  await page.keyboard.type('The rain had found the lamp room again. Marisol counted the drips the way her mother had taught her, one for each year the light had gone dark.');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Below her, the harbor kept its secrets. The empty boat had come in on the tide, and no one in Gull Point would say whose it was.');
  await waitSaved(page);
  const H = { 'x-studio-token': 'e2etoken0123456789', 'content-type': 'application/json' };
  const pid = (await (await page.request.get('/api/projects', { headers: H })).json())[0].id;
  const kinds = [['character', 'Marisol'], ['character', 'Ezra Vane'], ['location', 'The Harbor'], ['location', 'The Lamp Room'], ['theme', 'What the Tide Keeps'], ['storyline', 'Who Owns the Boat']];
  for (const [kind, title] of kinds) {
    const el = await (await page.request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind, title } })).json();
    for (let i = 0; i < 6; i++) await page.request.post(`/api/elements/${el.id}/statements`, { headers: H, data: { field: `note_${i}`, value: `Piece ${i} of ${title}`, status: i < 4 ? 'established' : 'developing' } });
  }
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const s = scheme === 'dark' ? '-night' : '';
    await nav(page).getByRole('button', { name: 'The Writing Room' }).click();
    await expect(editor(page)).toBeVisible();
    await shot(page, `01-writing-room${s}`);
    for (const [name, file] of [['Where was I', '02-where-was-i'], ['Story Brain', '03-story-brain'], ['Narrative Zoom', '04-narrative-zoom'], ['The Living Mosaic', '08-living-mosaic'], ['Settings', '05-settings'], ['Help', '06-help']] as const) {
      const b = nav(page).getByRole('button', { name: new RegExp(`^${name}`, 'i') });
      if (await b.count()) { await b.first().click(); await shot(page, `${file}${s}`); }
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  // The new rooms: the Scratch Pad, Scene Ideas, a scene card's face, Grow Your Story.
  await nav(page).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'Scratch Pad' }).click();
  await page.getByRole('button', { name: 'New Entry' }).click();
  await expect(page.locator('.pad-entry textarea').first()).toBeFocused();
  await page.keyboard.type('Why does Cyrus lie about the boat? Maybe he owes its owner money.');
  await shot(page, '09-scratch-pad');
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: /^Scene Ideas/ }).first().click();
  for (const t of ['The empty boat comes in on the tide', 'The lamp room at midnight, and someone is already there']) { await page.getByLabel('A New Scene Idea').fill(t); await page.getByRole('button', { name: 'Keep This Idea' }).click(); }
  await page.getByRole('group', { name: /Where "The empty boat/ }).getByRole('button', { name: 'Becoming a Scene' }).click();
  await shot(page, '10-scene-ideas');
  await page.getByRole('button', { name: 'Make a Scene Card' }).first().click();
  await page.waitForTimeout(500);
  await shot(page, '11-card-face');
  await nav(page).getByRole('button', { name: 'Grow Your Story' }).click();
  await page.getByRole('button', { name: /^3 The Characters/ }).click();
  await shot(page, '12-grow');
  await nav(page).getByRole('button', { name: 'The Living Mosaic' }).click();
  await page.locator('.stakes').scrollIntoViewIfNeeded().catch(() => {});
  await shot(page, '13-stakes');
  await page.getByRole('button', { name: 'Library', exact: true }).first().click();
  await shot(page, '07-library');
});
