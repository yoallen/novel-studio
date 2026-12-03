// Versions and File Names (Yolanda, 2026-12-03): chosen for each book in Settings, asked on the Export page.
import { test, expect } from '@playwright/test';
import { newNovel, editor, heroWrite, waitSaved } from './helpers';
const SHOT = process.env.SHOT_DIR;
const nav = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Views' });

test('a book names and numbers its files the way the writer chose', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await newNovel(page, 'The Keeper of Gull Point');
  await heroWrite(page).click(); await editor(page).click(); await page.keyboard.insertText('The rain had found the lamp room again.'); await waitSaved(page);

  await nav(page).getByRole('button', { name: 'Settings' }).click();
  const sec = page.getByRole('region', { name: 'Versions and File Names' });
  await expect(sec).toContainText('Version, Date and Time');
  await sec.getByRole('radio', { name: /Only When I Say So/ }).check();
  await sec.getByRole('spinbutton', { name: 'The Manuscript Version' }).fill('7');
  await sec.getByRole('spinbutton', { name: 'Planning Binder Version' }).fill('3');
  await expect(sec.locator('.version-preview')).toContainText(/The Keeper of Gull Point Planning Binder v3 \d{4}-\d{2}-\d{2} \d{4}\.docx/);
  await expect(sec.locator('.version-preview')).toContainText(/Planning Binder, Version 3, [A-Z][a-z]+ \d+, \d{4}, \d+:\d{2} [ap]\.m\./);
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Saved at/ })).toBeVisible();
  if (SHOT) { await sec.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/v-settings.png` }); }

  await nav(page).getByRole('button', { name: 'Import and Export' }).click();
  await page.getByRole('tab', { name: 'Send Something Out' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Export Presets' }).getByRole('radio').first()).toBeVisible();
  const box = page.getByRole('checkbox', { name: 'Make This Version 8' });
  await expect(box).toBeVisible();
  await expect(page.locator('.version-line')).toContainText(/The Keeper of Gull Point v7 \d{4}-\d{2}-\d{2} \d{4}\.docx/);
  await box.check();
  await expect(page.locator('.version-line')).toContainText(/v8 \d{4}-\d{2}-\d{2} \d{4}\.docx, stamped on the title page/);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  expect((await dl).suggestedFilename()).toMatch(/^The Keeper of Gull Point v8 /);
  // The number moved, and the box is ready for the next one.
  await expect(page.getByRole('checkbox', { name: 'Make This Version 9' })).not.toBeChecked();

  await page.getByRole('radio', { name: /Planning Binder/ }).check();
  await expect(page.getByRole('checkbox', { name: 'Make This Planning Binder Version 4' })).toBeVisible();
  if (SHOT) { await page.locator('.version-line').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/v-export.png` }); }
});
