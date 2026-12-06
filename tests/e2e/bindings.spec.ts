import { test, expect, Page } from '@playwright/test';
import { newNovel } from './helpers';
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// Bindings: the cloth around the page changes at once, stays after a reload, and nothing on the page changes meaning.
test('a binding recolors the cloth at once and is remembered on this computer', async ({ page }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Appearance/ }).first().click();
  const group = page.getByRole('radiogroup', { name: 'Binding' });
  await expect(group.getByRole('radio', { name: /Amethyst/ })).toHaveAttribute('aria-checked', 'true');
  const action = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--action').trim());
  await group.getByRole('radio', { name: /Emerald/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-binding', 'emerald');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cloth').trim())).toBe('#1d5a43');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--action').trim())).toBe(action);
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/binding-emerald.png` }); }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-binding', 'emerald');
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Appearance/ }).first().click();
  await page.getByRole('radio', { name: /Midnight/ }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).check();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/binding-midnight-dark.png` });
  await page.getByRole('radio', { name: /Amethyst/ }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-binding', /.+/);
});
