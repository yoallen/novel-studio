import { test, expect } from '@playwright/test';
import { newNovel, open, editor, heroWrite, waitSaved, TOKEN } from './helpers';

// The Café (Yolanda, 2026-12-03): music for the mood of the scene. The book is invented for the test.
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const shot = (name: string) => (process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/${name}.png` : undefined);
const TEXT = 'The fog had found the lamp room again. Marisol ate her supper standing up at the lamp, the way she had every night for twelve years, and did not look at the harbor.';

test('The Café: moods for scenes, music that follows them, and songs suggested for a mood', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;

  await request.put('/api/cafe', { headers: H, data: { on: false, genres: [], moods: [{ name: 'Moody', feel: 'moody', folder: '', playlist: '' }, { name: 'Light', feel: 'light', folder: '', playlist: '' }, { name: 'Tense', feel: 'tense', folder: '', playlist: '' }, { name: 'Tender', feel: 'tender', folder: '', playlist: '' }, { name: 'Joyful', feel: 'joyful', folder: '', playlist: '' }] } });
  await heroWrite(page).click(); await editor(page).click(); await page.keyboard.insertText(TEXT); await waitSaved(page);
  // Turn it on in Settings, add a mood of her own, and choose music she loves.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /The Café/ }).click();
  await page.getByLabel('Turn On The Café').check();
  await page.getByRole('button', { name: 'Add a Mood' }).click();
  await expect(page.getByLabel('Mood', { exact: true })).toHaveCount(6);
  const last = page.getByLabel('Mood', { exact: true }).last();
  await last.fill('Dread'); await last.blur();
  await expect(page.getByLabel('Sounds Like').last()).toHaveValue('mix');
  await expect(page.getByLabel('Sounds Like').last().locator('option:checked')).toHaveText('A Little of Everything');
  await page.getByLabel('Sounds Like').last().selectOption('tense');
  await page.getByRole('button', { name: 'Modal Jazz' }).click();
  await page.getByLabel('Add Your Own').fill('Sea Shanties'); await page.getByRole('button', { name: 'Add Your Own' }).click();
  await expect(page.getByRole('button', { name: 'Sea Shanties' })).toHaveAttribute('aria-pressed', 'true');
  // Dread gets its own genres for song suggestions, from the music she loves.
  await page.getByRole('button', { name: 'Choose Genres' }).last().click();
  await page.locator('.mood-genres').getByRole('button', { name: 'Sea Shanties' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.mood-row').last()).toContainText('Sea Shanties');
  if (shot('cafe-settings')) await page.screenshot({ path: shot('cafe-settings') });
  // With playlists, each row asks for its playlist instead of Sounds Like.
  await page.getByLabel(/My Streaming Playlists/).check();
  await expect(page.getByLabel('Playlist Link')).toHaveCount(6);
  await expect(page.getByLabel('Sounds Like')).toHaveCount(0);
  if (shot('cafe-settings-playlists')) { await page.getByLabel('Playlist Link').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: shot('cafe-settings-playlists') }); }
  await page.getByLabel(/Built In/).check();
  const s = await (await request.get('/api/cafe', { headers: H })).json();
  expect(s.on).toBe(true);
  expect(s.moods.map((m: any) => m.name)).toEqual(['Moody', 'Light', 'Tense', 'Tender', 'Joyful', 'Dread']);
  expect(s.moods.at(-1).feel).toBe('tense');
  expect(s.genres).toEqual(['Modal Jazz', 'Sea Shanties']);
  expect(s.moods.at(-1).genres).toEqual(['Sea Shanties']);
  expect(s.moods[0].genres).toEqual([]);

  // The Writing Room: the card at the foot of the Binder.
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  const card = page.getByRole('region', { name: 'The Café' });
  await expect(card).toBeVisible();
  await card.getByLabel('Mood for This Scene').selectOption('Tender');
  await expect(card.getByText('Tender, built in')).toBeVisible();
  // A new scene keeps the mood of the one before it.
  await page.getByRole('button', { name: 'Add Scene' }).click();
  await expect(card.getByLabel('Mood for This Scene')).toHaveValue('Tender');
  await card.getByRole('button', { name: 'Quiet' }).click();
  await expect(card.getByText('Quiet', { exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Play' }).click();
  await expect(card.getByText('Tender, built in')).toBeVisible();
  if (shot('cafe-card')) await page.screenshot({ path: shot('cafe-card') });

  // Focus: a small pen note says what is playing.
  await page.getByRole('button', { name: 'Focus', exact: true }).click();
  await expect(page.getByLabel('The Café')).toContainText('Tender, built in');
  if (shot('cafe-focus')) await page.screenshot({ path: shot('cafe-focus') });
  await page.getByRole('button', { name: 'Leave Focus' }).click();

  // Songs for the mood, from the Sounding Board, each opening in her music service.
  await request.put('/api/ai/key', { headers: H, data: { key: 'sk-test-key' } });
  await request.patch(`/api/projects/${pid}/ai`, { headers: H, data: { enabled: true } });
  await card.getByRole('button', { name: 'Suggest Songs' }).click();
  const songs = page.getByRole('complementary', { name: 'Song Suggestions' });
  await expect(songs.getByRole('heading', { name: 'Songs for Tender' })).toBeVisible();
  await expect(songs.getByText('Peace Piece')).toBeVisible();
  await expect(songs.getByRole('link', { name: 'Find It on Amazon Music' }).first()).toHaveAttribute('href', /music\.amazon\.com\/search\/Peace%20Piece%20Bill%20Evans/);
  if (shot('cafe-songs')) await page.screenshot({ path: shot('cafe-songs') });
});
