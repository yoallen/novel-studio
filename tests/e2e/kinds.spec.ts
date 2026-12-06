import { test, expect } from '@playwright/test';
import { TOKEN } from './helpers';
const SHOT = process.env.SHOT_DIR;

test('Start a Project: a publication speaks in issues and pieces, and beats step aside', async ({ page }) => {
  await page.goto('/#t=' + TOKEN);
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Start a Project' }) });
  await form.getByLabel('A Publication').check();
  await form.getByLabel('Working Title').fill('Pix & Patter');
  await expect(form.getByRole('button', { name: 'Start From a Manuscript or Story Bible' })).toHaveCount(0);
  if (SHOT) { await form.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/start-project.png` }); }
  await form.getByRole('button', { name: 'Start Writing' }).click();
  const binder = page.getByRole('complementary', { name: 'Binder' });
  await expect(binder).toContainText('Issue 1');
  await expect(binder).toContainText('Piece 1');
  await expect(binder.getByRole('button', { name: 'New Issue' })).toBeVisible();
  await expect(binder.getByRole('button', { name: 'Add Piece' })).toBeVisible();
  const views = page.getByRole('navigation', { name: 'Views' });
  await expect(views.getByRole('button', { name: 'Narrative Zoom' })).toHaveCount(0);
  await expect(views.getByRole('button', { name: 'Grow Your Story' })).toHaveCount(0);
  if (SHOT) await page.screenshot({ path: `${SHOT}/publication-binder.png` });
});
