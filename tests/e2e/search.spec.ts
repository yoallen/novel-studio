import { test, expect } from '@playwright/test';
import { newNovel } from './helpers';

const nav = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Views' });

// Every search result opens where it lives: a message opens inside its conversation, marked.
test('a search result opens its conversation at the very message', async ({ page }) => {
  await newNovel(page, 'Search opens');
  await nav(page).getByRole('button', { name: 'Conversations' }).click();
  await page.getByRole('button', { name: 'Bring In a Conversation' }).click();
  await page.getByLabel('Name').fill('Theme talk');
  await page.getByLabel('The Conversation').fill('### Yolanda Allen | 2026-10-13 | text\n\nAna says it to Cyrus: you cannot keep a light for people you will not let in.\n\n### Claude | 2026-10-13 | text\n\nNow it works.');
  await page.getByRole('button', { name: 'Bring It In' }).click();
  await page.getByRole('button', { name: 'Open It' }).click();
  await nav(page).getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search This Novel' }).fill('let in');
  await page.getByRole('button', { name: 'Theme talk' }).click();
  await expect(page.getByRole('heading', { name: 'Theme talk' })).toBeVisible();
  await expect(page.locator('section.found')).toContainText('people you will not let in');
});
