import { test, expect } from '@playwright/test';
import { newNovel } from './helpers';

const SHOT = process.env.SHOT_DIR;

test('a first-visit welcome in each room, once, with Show Me the Welcome Again; Looking for This? in Help', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__nsWelcome = true; });
  await newNovel(page, 'The Keeper of Gull Point');
  const views = page.getByRole('navigation', { name: 'Views' });
  await views.getByRole('button', { name: 'Story Brain' }).click();
  const note = page.getByRole('complementary', { name: 'Welcome to the Story Brain' });
  await expect(note).toBeVisible();
  await expect(note).toContainText('Three things to try first');
  await page.waitForTimeout(500);
  if (SHOT) await page.screenshot({ path: `${SHOT}/welcome-brain.png` });
  await note.getByRole('button', { name: 'Got It' }).click();
  await expect(note).toBeHidden();
  // Once: leaving and coming back does not bring it again.
  await views.getByRole('button', { name: 'Where was I' }).click();
  await views.getByRole('button', { name: 'Story Brain' }).click();
  await expect(page.getByRole('complementary', { name: 'Welcome to the Story Brain' })).toBeHidden();
  await page.locator('.common-things summary').first().click();
  await page.getByRole('button', { name: 'Show Me the Welcome Again' }).click();
  await expect(page.getByRole('complementary', { name: 'Welcome to the Story Brain' })).toBeVisible();
  // A job from the welcome opens How To.
  await page.getByRole('complementary', { name: 'Welcome to the Story Brain' }).getByRole('button', { name: 'Add a Character' }).click();
  await expect(page.getByRole('heading', { name: 'Add a Character', level: 1 })).toBeVisible();
  // Help in plain words.
  await page.keyboard.press('F1');
  await page.getByLabel('Search the Guide').fill('how do I get back a scene I deleted');
  await expect(page.locator('.help-looking')).toContainText('Bring Back Something I Deleted');
  if (SHOT) await page.screenshot({ path: `${SHOT}/help-looking.png` });
  await page.locator('.help-looking').getByRole('button', { name: 'Bring Back Something I Deleted' }).click();
  await expect(page.getByRole('heading', { name: 'Bring Back Something I Deleted', level: 1 })).toBeVisible();
});

test('the Practice Book opens The Keeper of Gull Point, and Start It Over asks first', async ({ page }) => {
  await page.goto('/#t=e2etoken0123456789');
  await page.getByRole('button', { name: /^(Make|Open) the Practice Book$/ }).click();
  await expect(page.getByRole('banner').getByRole('button', { name: 'The Keeper of Gull Point (Practice Book)' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: /The lamp at dusk 171/ }).click();
  await expect(page.locator('.ProseMirror')).toContainText('Marisol');
  if (SHOT) await page.screenshot({ path: `${SHOT}/practice-book.png` });
  await page.getByRole('banner').getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Start It Over' }).click();
  await expect(page.getByText('Move this copy to Removed Novels and start a fresh one?')).toBeVisible();
  await page.getByRole('button', { name: 'Keep It' }).click();
  await expect(page.getByRole('button', { name: 'Open the Practice Book' })).toBeVisible();
});
