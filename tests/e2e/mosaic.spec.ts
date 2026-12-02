import { test, expect } from '@playwright/test';
import { newNovel, open, editor, heroWrite, waitSaved, TOKEN } from './helpers';

// Mosaic & Ink: the edition with no AI in it. Runs only against a Mosaic & Ink build
// (STORY_EDITION=mosaic for both the window build and the server).
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const shot = (name: string) => (process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/${name}.png` : undefined);

test.skip(process.env.STORY_EDITION !== 'mosaic', 'Mosaic & Ink build only');

test('Mosaic & Ink has its own name, its own line, and no trace of an AI', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Mosaic & Ink' })).toBeVisible();
  await expect(page.getByText('. . . until the book is finished.')).toBeVisible();
  await expect(page.getByText(/tell .* about you/i)).toHaveCount(0);
  if (shot('w-library')) await page.screenshot({ path: shot('w-library') });

  await newNovel(page, 'The Death of Sabrina Sawyer');
  const views = page.getByRole('navigation', { name: 'Views' });
  await expect(views.getByRole('button', { name: 'Conversations' })).toHaveCount(0);
  if (shot('w-home')) await page.screenshot({ path: shot('w-home') });

  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText('Sabrina Sawyer died on a Tuesday, which was rude, because Tuesday was her day off.');
  await waitSaved(page);
  await expect(page.getByRole('button', { name: 'Ask about this scene' })).toHaveCount(0);
  if (shot('w-writing')) await page.screenshot({ path: shot('w-writing') });

  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Death of Sabrina Sawyer').id;
  await views.getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: /^Characters/ }).click();
  await page.getByLabel('New Character').fill('Bria');
  await page.getByRole('button', { name: 'Add character' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Bria');
  await expect(page.getByText('Kept for you').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask about this' })).toHaveCount(0);
  if (shot('w-record')) await page.screenshot({ path: shot('w-record') });

  await views.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('tab', { name: /The Sounding Board/ })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /About you/ })).toHaveCount(0);
  await expect(page.getByText(/Mosaic & Ink, version/)).toBeVisible();
  if (shot('w-settings')) await page.screenshot({ path: shot('w-settings') });

  await views.getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Mosaic & Ink' })).toBeVisible();
  if (shot('w-help')) await page.screenshot({ path: shot('w-help') });
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/collaborator|Sounding Board|ChatGPT|Claude|Story Canon/);

  // The server agrees: no collaborator to ask.
  expect((await request.get(`/api/projects/${pid}/ai`, { headers: H })).status()).toBe(404);
});
