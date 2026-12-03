import { test, expect } from '@playwright/test';
import { newNovel, waitSaved, editor, heroWrite } from './helpers';

// November in miniature: a daily goal and a writing push set in Settings; words typed today
// show on Where was I as today's column, in ink once the goal is met.
test('drafting progress: a push and a daily goal, tracked day by day on Where was I', async ({ page }) => {
  await newNovel(page, 'Push Test');
  const views = page.getByRole('navigation', { name: 'Views' });
  const day = (offset: number) => page.evaluate((o) => { const d = new Date(); d.setDate(d.getDate() + o); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, offset);

  await views.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Goals and Focused Efforts/i }).click();
  const push = page.getByRole('region', { name: 'A Writing Push' });
  await push.getByRole('button', { name: 'November, 50,000 Words' }).click();
  await push.getByLabel('Name It').fill('The sprint');
  await push.getByLabel('First Day').fill(await day(-2));
  await push.getByLabel('Last Day').fill(await day(7));
  await push.getByLabel('Words to Write in It').fill('50');
  await expect(push).toContainText('about 5 words a day for 10 days');
  await expect(push).toContainText('your daily goal on those days only');
  await page.getByRole('button', { name: 'Save Settings' }).click();

  await views.getByRole('button', { name: 'Where was I' }).click();
  const progress = page.getByRole('region', { name: 'The sprint' });
  // Two days in with nothing written: all 50 words are shared by the 8 days left, so 7 today.
  await expect(progress).toContainText("Today's share of The sprint is 7 words. You've written 0.");
  await expect(progress.getByRole('list', { name: /^Words each day/i }).getByRole('listitem')).toHaveCount(10);

  await heroWrite(page).click();
  await expect(editor(page)).toHaveAttribute('contenteditable', 'true');
  await editor(page).click();
  await page.keyboard.type('One two three four five six seven.');
  await waitSaved(page);

  await views.getByRole('button', { name: 'Where was I' }).click();
  await expect(progress).toContainText("Today's share of The sprint is 7 words. You've written 7, so today is done.");
  const today = progress.locator('li[data-today]');
  await expect(today).toHaveAttribute('data-mark', 'ink');
  await expect(today).toHaveAttribute('aria-label', /7 words, goal met/);
  await expect(progress).toContainText('So Far7 of 50');
  await expect(progress).toContainText('Days in a Row1');
  await expect(progress).toContainText('about 7 a day after today, 7 days left');
});
