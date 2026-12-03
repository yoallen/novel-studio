import { test, expect } from '@playwright/test';
import { newNovel } from './helpers';

// Choosing a speculative genre opens the worldbuilding kit in the Story Brain.
test('fantasy opens the worldbuilding kit: kinds of beings, magic, world history and more', async ({ page }) => {
  await newNovel(page, 'Aruria');
  await page.getByRole('region', { name: 'Plant the Seed' }).getByRole('button', { name: 'Not Now' }).click();
  const views = page.getByRole('navigation', { name: 'Views' });
  await views.getByRole('button', { name: 'Story Brain' }).click();
  await expect(page.getByRole('button', { name: /Kinds of Beings/i })).toHaveCount(0);
  await views.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Open Novel Setup' }).click();
  await page.getByRole('tab', { name: /Genres/i }).click();
  await page.getByRole('region', { name: 'Genres' }).getByLabel('Fantasy', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Genres' }).getByLabel('Fantasy', { exact: true })).toBeChecked();
  await views.getByRole('button', { name: 'Story Brain' }).click();
  for (const k of ['Kinds of Beings', 'Magic and Powers', 'Cultures and Peoples', 'World History', 'In-World Documents']) {
    await expect(page.getByRole('complementary', { name: 'Story Brain Sections' }).getByRole('button', { name: new RegExp(`^${k}`) })).toBeVisible();
  }
});
