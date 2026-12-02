import { test, expect } from '@playwright/test';
import { newNovel, open, editor, heroWrite, waitSaved, TOKEN } from './helpers';

// Mosaic & Ink: the Sounding Board is built in and switched off until the writer turns it on.
// Runs only against a Mosaic & Ink build (STORY_EDITION=mosaic for both the window build and the server).
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const shot = (name: string) => (process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/${name}.png` : undefined);

test.skip(process.env.STORY_EDITION !== 'mosaic', 'Mosaic & Ink build only');

test('Mosaic & Ink starts with the Sounding Board off, and no trace of it outside its Settings page', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Mosaic & Ink' })).toBeVisible();
  await expect(page.getByText('. . . until the book is finished.')).toBeVisible();
  await expect(page.getByText(/tell .* about you/i)).toHaveCount(0);
  if (shot('w-library')) await page.screenshot({ path: shot('w-library') });

  await newNovel(page, 'The Death of Sabrina Sawyer');
  const views = page.getByRole('navigation', { name: 'Views' });
  await expect(views.getByRole('button', { name: 'Conversations' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Loose ends/ })).toBeVisible();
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
  // Mosaic & Ink's words: a Tag, and the writer's own words for how settled an idea is.
  await expect(page.getByLabel('Tag')).toBeVisible();
  await expect(page.getByText('Thinking about it (pencil)')).toBeVisible();
  await expect(page.getByText("I'm not sure (a blank line)")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask about this' })).toHaveCount(0);
  if (shot('w-record')) await page.screenshot({ path: shot('w-record') });

  await views.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('tab', { name: /About you/ })).toHaveCount(0);
  await page.getByRole('tab', { name: /Writing/ }).click();
  await expect(page.getByRole('heading', { name: "I've got it" })).toBeVisible();
  await expect(page.getByText('Shown instead of "Thinking about it"')).toBeVisible();
  if (shot('w-tag-settings')) { await page.getByRole('heading', { name: "I've got it" }).scrollIntoViewIfNeeded(); await page.screenshot({ path: shot('w-tag-settings') }); }
  await page.getByRole('tab', { name: /The Sounding Board/ }).click();
  const board = page.locator('#set-collab');
  await expect(board.getByText('Off', { exact: true })).toBeVisible();
  await expect(board.getByText('Use it responsibly.')).toBeVisible();
  await expect(page.getByText(/Mosaic & Ink, version/)).toBeVisible();
  if (shot('w-settings')) await page.screenshot({ path: shot('w-settings') });

  await views.getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Mosaic & Ink' })).toBeVisible();
  if (shot('w-help')) await page.screenshot({ path: shot('w-help') });
  expect(await page.locator('body').innerText()).not.toMatch(/collaborator|Story Canon/);

  // The server agrees: no Sounding Board to ask while it is off.
  expect((await request.get(`/api/projects/${pid}/ai`, { headers: H })).status()).toBe(404);
});

test('Turning the Sounding Board on brings every part of it, and turning it off puts it all away', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await newNovel(page, 'The Sounding Board Test');
  const views = page.getByRole('navigation', { name: 'Views' });
  await views.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /The Sounding Board/ }).click();
  await page.getByRole('button', { name: 'Turn on the Sounding Board' }).click();
  const ask = page.getByRole('dialog', { name: 'Turn on the Sounding Board?' });
  await expect(ask).toBeVisible();
  if (shot('w-board-ask')) await page.screenshot({ path: shot('w-board-ask') });
  await ask.getByRole('button', { name: 'Not now' }).click();
  await expect(ask).toHaveCount(0);
  await page.getByRole('button', { name: 'Turn on the Sounding Board' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn it on' }).click();

  // The window reopens on the same page, now on, with everything in place.
  const board = page.locator('#set-collab');
  await expect(board.getByText('On', { exact: true })).toBeVisible();
  await expect(board.getByLabel('Claude API key')).toBeVisible();
  await expect(board.getByLabel(/Use the Sounding Board with The Sounding Board Test/)).toBeVisible();
  await expect(page.getByRole('tab', { name: /About you/ })).toBeVisible();
  await expect(views.getByRole('button', { name: 'Conversations' })).toBeVisible();
  if (shot('w-board-on')) { await board.getByRole('button', { name: 'Turn off the Sounding Board' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: shot('w-board-on') }); }
  expect((await (await request.get('/api/sounding-board', { headers: H })).json()).on).toBe(true);

  await board.getByRole('button', { name: 'Turn off the Sounding Board' }).click();
  await expect(page.locator('#set-collab').getByText('Off', { exact: true })).toBeVisible();
  await expect(views.getByRole('button', { name: 'Conversations' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /About you/ })).toHaveCount(0);
});
