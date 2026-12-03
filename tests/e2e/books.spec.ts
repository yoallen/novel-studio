import { test, expect, Page } from '@playwright/test';
import { open, newNovel, editor, waitSaved, heroWrite } from './helpers';

const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('several books at different stages; switching keeps each one\'s place; a draft is kept and compared', async ({ page }) => {
  await newNovel(page, 'Book Plotting');
  await page.getByRole('group', { name: 'This Book' }).getByRole('combobox').selectOption('Plotting and planning');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByLabel('Working Title').fill('Book Drafting');
  await page.getByRole('button', { name: 'Start Writing' }).click();
  // Start writing opens the page itself.
  await expect(editor(page)).toHaveAttribute('contenteditable', 'true');
  await editor(page).click();
  await page.keyboard.type('Kevin said it was not his fault.');
  await waitSaved(page);

  await page.getByRole('button', { name: /Book Drafting/i }).click();
  await page.getByRole('menuitem', { name: /Book Plotting/i }).click();
  await expect(page.getByRole('button', { name: /Book Plotting/i })).toBeVisible();
  await page.getByRole('button', { name: /Book Plotting/i }).click();
  await page.getByRole('menuitem', { name: /Book Drafting/i }).click();
  await page.getByRole('button', { name: 'Return to Writing' }).or(heroWrite(page)).first().click();
  await expect(editor(page)).toContainText('not his fault');

  await nav(page).getByRole('button', { name: 'Where was I' }).click();
  await page.getByRole('button', { name: 'Drafts' }).click();
  await page.getByRole('button', { name: 'This Draft Is Done' }).click();
  await page.getByRole('button', { name: /Keep first draft and start the next/i }).click();
  await expect(page.getByRole('status')).toContainText('You are now in the second draft.');
  await page.getByRole('button', { name: 'Compare With Now' }).click();
  await expect(page.getByRole('region', { name: 'Comparison' })).toContainText('0 scenes changed');

  await page.getByRole('button', { name: 'Library' }).click();
  const shelf = page.getByRole('list', { name: 'Your Novels' });
  await expect(shelf).toContainText('Book Plotting');
  await expect(shelf.getByLabel('Stage of Book Plotting')).toHaveValue('Plotting and planning');
  await expect(shelf.getByLabel('Stage of Book Drafting')).toHaveValue('Second draft');
});

test('a method of her own, from any teacher, with its own beats, becomes a novel\'s beat sheet', async ({ page }) => {
  await newNovel(page, 'Method Book');
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /All My Novels/i }).click();
  await page.getByRole('button', { name: 'Open My Methods' }).click();
  await page.getByRole('button', { name: 'Make a Method of My Own' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Fichtean Curve');
  await page.getByLabel('Where It Comes From (Teacher, Book, Course)').fill('John Gardner');
  await page.getByRole('button', { name: 'Three-Act Structure' }).click();
  await expect(page.getByLabel('Beat Name').first()).toHaveValue('Setup');
  await page.getByLabel('Beat Name').first().fill('First crisis');
  await page.getByRole('button', { name: 'Save This Method' }).click();
  await expect(page.getByRole('status')).toContainText('Fichtean Curve is saved.');
  await page.getByRole('button', { name: 'Novel Setup' }).click();
  await page.getByRole('tab', { name: /My Storytelling Toolkit/i }).click();
  const kit = page.getByRole('region', { name: 'Storytelling Toolkit' });
  await kit.getByLabel(/Fichtean Curve/i).click();
  await expect(kit.getByLabel(/Fichtean Curve/i)).toBeChecked();
  await nav(page).getByRole('button', { name: 'Narrative Zoom' }).click();
  await page.getByRole('tab', { name: 'Board' }).click();
  await expect(page.getByRole('main').getByRole('button', { name: /First crisis/i })).toBeVisible();
  // The strip above the page follows the new spine too.
  await expect(page.getByRole('group', { name: /Story Strip/i }).getByRole('button', { name: 'First crisis' })).toBeAttached();
});
