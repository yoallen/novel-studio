import { test, expect, Page } from '@playwright/test';
import { TOKEN } from './helpers';
const SHOT = process.env.SHOT_DIR;
const views = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// Every screen a publication or a nonfiction book sees speaks its language: Where Was I?, the setup pages,
// Remind Me, the mosaic, the Media Kit, Settings and the Library.

async function start(page: Page, kind: 'A Publication' | 'A Nonfiction Book', title: string) {
  await page.goto('/#t=' + TOKEN);
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Start a Project' }) });
  await form.getByLabel(kind).check();
  await form.getByLabel('Working Title').fill(title);
  await form.getByRole('button', { name: 'Start Writing' }).click();
  await expect(page.getByRole('complementary', { name: 'Binder' })).toBeVisible();
}

test('a publication: Where Was I? shows the next issue, and every screen speaks of issues and pieces', async ({ page }) => {
  const title = `Harbor Weekly ${Date.now()}`;
  await start(page, 'A Publication', title);
  await views(page).getByRole('button', { name: 'Where Was I?' }).click();
  const home = page.locator('.content').first();
  await expect(home).toContainText('opens here every time you come back to this publication');
  await expect(page.getByRole('heading', { name: 'Start Your Publication' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Plant the Seed' })).toHaveCount(0);
  await expect(page.getByLabel('Stage')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'I Finished This Draft' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Set Up This Publication' })).toBeVisible();
  const remind = page.getByRole('navigation', { name: 'Remind Me, on Where Was I?' });
  await expect(remind.getByRole('button', { name: 'What Is Due Next?' })).toBeVisible();
  await expect(remind.getByRole('button', { name: 'Where Did I Leave a Storyline?' })).toHaveCount(0);
  if (SHOT) { await page.getByRole('heading', { name: 'Start Your Publication' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/pub-home-blank.png` }); }

  await page.getByLabel('Who Is It For?').fill('People on both sides of the water who want the harbor news before the ferry does.');
  await page.getByLabel('What Does Every Issue Promise Them?').fill('The week on the water, so you are never the last to know.');
  await page.getByLabel('What Leads the First Issue?').fill('The Boat That Came Home');
  await page.getByRole('button', { name: 'Start It' }).click();
  await expect(page.getByLabel('Piece Title')).toHaveValue('The Boat That Came Home');

  await views(page).getByRole('button', { name: 'Where Was I?' }).click();
  const desk = page.getByRole('region', { name: 'The Next Issue' });
  await expect(desk).toContainText('The Boat That Came Home');
  await expect(desk).toContainText('Before It Goes Out');
  await expect(desk).toContainText('A date to go out.');
  await expect(page.locator('.hero .next')).toContainText('Write "The Boat That Came Home"');
  await desk.getByLabel('Status').selectOption({ label: 'In Progress' });
  await expect(desk.getByLabel('Status')).toHaveValue('in_progress');
  if (SHOT) { await desk.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/pub-home.png` }); await desk.screenshot({ path: `${SHOT}/pub-desk.png` }); }
  await remind.getByRole('button', { name: 'What Is Due Next?' }).click();
  await expect(page.getByRole('complementary', { name: 'Remind Me' })).toContainText('The Boat That Came Home');
  if (SHOT) await page.screenshot({ path: `${SHOT}/pub-remind.png` });
  await page.getByRole('complementary', { name: 'Remind Me' }).getByRole('button', { name: 'Close' }).click();

  // Publication Setup: the newsletter kit turns on email, and the desk then asks for a subject line.
  await page.getByRole('button', { name: 'Set Up This Publication' }).click();
  await page.getByRole('radio', { name: /Newsletter/ }).click();
  await page.getByRole('button', { name: 'Use the Newsletter Kit' }).click();
  await expect(page.getByText('The Newsletter Kit is set up.')).toBeVisible();
  await views(page).getByRole('button', { name: 'Where Was I?' }).click();
  await expect(desk).toContainText('A subject line for the email.');
  await expect(page.getByRole('button', { name: 'Set Up This Publication' })).toHaveCount(0);

  // The Media Kit takes the place of The Pitch Kit; Book Design steps aside.
  await expect(views(page).getByRole('button', { name: 'Book Design' })).toHaveCount(0);
  await views(page).getByRole('button', { name: 'The Media Kit' }).click();
  await expect(page.getByRole('heading', { name: 'The Media Kit' })).toBeVisible();
  await expect(page.getByText('From Publication Setup')).toBeVisible();
  await page.getByLabel('The One-Line Pitch').fill('The week on the harbor, for everyone who lives by the tide table.');
  await page.getByLabel('The One-Line Pitch').blur();
  if (SHOT) { await page.screenshot({ path: `${SHOT}/pub-media-kit.png` }); await page.getByRole('heading', { name: 'For Sponsors and Partners' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/pub-media-kit2.png` }); }

  await views(page).getByRole('button', { name: 'The Living Mosaic' }).click();
  await expect(page.getByRole('heading', { name: 'Your Publication Taking Shape' })).toBeVisible();
  await expect(page.locator('.mosaic-legend')).toContainText('Issues Sent');
  if (SHOT) await page.screenshot({ path: `${SHOT}/pub-mosaic.png` });
  await views(page).getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings for This Publication' })).toBeVisible();
  if (SHOT) await page.screenshot({ path: `${SHOT}/pub-settings.png` });

  await page.getByRole('button', { name: 'Library' }).first().click();
  await expect(page.getByRole('heading', { name: 'Your Projects' })).toBeVisible();
  await expect(page.locator('.book', { hasText: title })).toContainText('Publication');
  await expect(page.locator('.book', { hasText: title })).toContainText('Write "The Boat That Came Home"');
  if (SHOT) { await page.locator('.book', { hasText: title }).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/pub-library.png` }); }
});

test('a nonfiction book: Where Was I?, Book Setup with its kits, and the reader and the promise', async ({ page }) => {
  await start(page, 'A Nonfiction Book', `Keeping the Light ${Date.now()}`);
  await views(page).getByRole('button', { name: 'Where Was I?' }).click();
  await expect(page.getByRole('heading', { name: 'Start Your Book' })).toBeVisible();
  await page.getByLabel('Who Is This Book For?').fill('Someone who grew up near the water and left.');
  await page.getByLabel('What Is Your First Chapter?').fill('Reading the Sea');
  await page.getByLabel('What Does It Promise the Reader?').fill('You will know how a keeper reads the sea for weather.');
  await page.getByRole('button', { name: 'Start It' }).click();
  await expect(page.getByRole('heading', { name: /Is Set Up$/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Memoir/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Genres' })).toHaveCount(0);
  await page.getByRole('radio', { name: /Narrative Nonfiction/ }).click();
  await page.getByRole('button', { name: 'Use the Narrative Nonfiction Kit' }).click();
  await expect(page.getByText('Started from the Narrative Nonfiction Kit.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make This My Starting Point for New Novels' })).toHaveCount(0);
  if (SHOT) { await page.screenshot({ path: `${SHOT}/nf-setup.png` }); await page.getByRole('tab', { name: 'The Reader and the Promise' }).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/nf-setup2.png` }); }

  await views(page).getByRole('button', { name: 'Where Was I?' }).click();
  const book = page.getByRole('region', { name: 'The Book at a Glance' });
  await expect(book).toContainText('Someone who grew up near the water and left.');
  await expect(book).toContainText('Reading the Sea');
  await expect(book).toContainText('You will know how a keeper reads the sea for weather.');
  await expect(page.getByRole('button', { name: 'See Your Book Taking Shape' })).toBeVisible();
  if (SHOT) { await book.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/nf-home.png` }); await book.screenshot({ path: `${SHOT}/nf-desk.png` }); }
});
