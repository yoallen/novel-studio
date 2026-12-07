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

test("a piece's writer: what kind of piece, Thinking It Through by kind, the stages, The Outline, Does It Hold Together?", async ({ page }) => {
  await start(page, 'A Publication', `The Packet Essays ${Date.now()}`);
  const card = page.getByRole('complementary', { name: 'The Article Card' });
  await expect(card.getByLabel('Where I Am in the Writing')).toHaveValue('prewriting');
  await card.getByRole('tab', { name: /What Kind of Piece/ }).click();
  await expect(card.getByRole('combobox', { name: 'Kind of Piece', exact: true })).toHaveValue('');
  await expect(card).toContainText('Some start with something to understand.');
  // Still discovering: the prewriting questions are about discovery, and nothing asks for a thesis.
  await card.getByText('Questions for Prewriting and Discovery').click();
  await expect(card).toContainText('Do you have something to say about it, or something to understand?');
  await card.getByRole('button', { name: 'Try Another Way In' }).click();
  await card.getByLabel('As').selectOption({ label: 'The Personal Column' });
  await card.getByLabel('The Way In').fill('Why everyone says the matter is closed, and nobody says who closed it.');
  await card.getByLabel('The Way In').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-kind.png` });
  await card.getByRole('button', { name: 'Make It The Personal Column' }).click();
  await expect(card.getByRole('combobox', { name: 'Kind of Piece', exact: true })).toHaveValue('column');
  await expect(card).toContainText('Driven by a Question or an Experience');

  // A column's heart is a question; it explores experiences and contradictions, with no objection to answer.
  await card.getByRole('tab', { name: /Thinking It Through/ }).click();
  await card.getByLabel('The Question I Am Exploring').fill('Why does everyone say the matter is closed?');
  await expect(card.getByLabel('Experiences and Observations')).toBeVisible();
  await expect(card.getByLabel('The Best Objection')).toHaveCount(0);
  // Ask a Deeper Question: choose a way of thinking, start from its pattern, make it hers, and use it as the heart.
  await card.getByRole('radio', { name: 'Establish a Distinction' }).click();
  await expect(card).toContainText('What separates ___ from ___?');
  await card.getByRole('button', { name: 'Start a Question From This Pattern' }).click();
  await card.getByLabel('My Question 1').fill('What separates loyalty that holds a town together from loyalty that keeps it from the truth?');
  await card.getByLabel('My Question 1').blur();
  await expect(card.getByLabel('My Question 1')).toHaveValue(/^What separates loyalty/);
  if (SHOT) { await card.locator('.press-deeper').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/piece-deeper.png` }); }
  await card.getByRole('button', { name: 'Make It The Question I Am Exploring' }).click();
  await expect(card.getByLabel('The Question I Am Exploring')).toHaveValue('What separates loyalty that holds a town together from loyalty that keeps it from the truth?');
  await card.getByLabel('The Question I Am Exploring').fill('Why does everyone say the matter is closed?');
  await card.getByLabel('The Question I Am Exploring').blur();
  await card.getByLabel('What the Reader Takes Away').fill('Closed is a word people use when they are still afraid of the answer.');
  await card.getByLabel('What the Reader Takes Away').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-thinking-column.png` });

  // The same piece as an opinion essay: the heart becomes a thesis, with the best objection and an answer.
  await card.getByRole('tab', { name: /What Kind of Piece/ }).click();
  await card.getByRole('combobox', { name: 'Kind of Piece', exact: true }).selectOption({ label: 'The Opinion Essay' });
  await card.getByRole('tab', { name: /Thinking It Through/ }).click();
  await expect(card.locator('label', { has: page.locator('span', { hasText: /^Thesis$/ }) }).locator('textarea')).toHaveValue('Why does everyone say the matter is closed?');
  await card.locator('label', { has: page.locator('span', { hasText: /^Thesis$/ }) }).locator('textarea').fill('A harbor that will not ask what went wrong will keep losing boats.');
  await card.getByLabel('The Best Objection').fill('Reopening an old loss hurts families who have made what peace they could.');
  await card.getByLabel('The Best Objection').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-thinking.png` });

  await card.getByRole('tab', { name: /The Outline/ }).click();
  await card.getByRole('button', { name: 'Lay Out the Moves of The Opinion Essay' }).click();
  await expect(card.getByLabel('Move 1')).toHaveValue('The Opening');
  await expect(card.getByLabel('Move 8')).toHaveValue('The Closing');
  await card.getByLabel('What goes in The Opening').fill('At the inquest.');
  await card.getByLabel('What goes in The Opening').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-outline.png` });

  // Drafting folds the checking away; revising brings Does It Hold Together?
  await card.getByLabel('Where I Am in the Writing').selectOption({ label: 'Drafting' });
  await card.getByRole('tab', { name: /Sources and Facts/ }).click();
  await expect(card).toContainText('While you draft, the checking waits');
  await card.getByLabel('Where I Am in the Writing').selectOption({ label: 'Revising' });
  await expect(card).toContainText('Originality: what here could only you have written?');
  await card.getByRole('tab', { name: /Does It Hold Together/ }).click();
  const holds = card.locator('.press-holds');
  await expect(holds.locator('li[data-ok]', { hasText: 'The heart of the piece: Thesis.' })).toHaveCount(1);
  await expect(holds.locator('li:not([data-ok])', { hasText: 'your answer to it' })).toHaveCount(1);
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-holds.png` });

  await page.getByRole('button', { name: 'High Beam' }).click();
  const beam = page.getByRole('complementary', { name: 'High Beam' });
  await expect(beam).toContainText('What Is This Piece For?');
  await expect(beam).toContainText('A harbor that will not ask what went wrong will keep losing boats.');
  await expect(beam).toContainText('At the inquest.');
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-highbeam.png` });
});

test('reading her own draft: keep the version, read as a reader first, ideas, craft moves, and a piece that blends kinds', async ({ page }) => {
  await start(page, 'A Publication', `Dear Port Ellery ${Date.now()}`);
  await page.locator('.ProseMirror').click();
  await page.keyboard.type('Dear Port Ellery, you have told yourselves the matter is closed.');
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 15_000 });
  const card = page.getByRole('complementary', { name: 'The Article Card' });
  await card.getByLabel('Where I Am in the Writing').selectOption({ label: 'Drafting' });
  await expect(card).toContainText('You have worked in Prewriting and Discovery, Drafting.');
  await card.getByRole('tab', { name: /What Kind of Piece/ }).click();
  await card.getByRole('combobox', { name: 'Kind of Piece', exact: true }).selectOption({ label: 'The Open Letter' });
  await card.getByText('It Also Has Something Of').click();
  await card.locator('.press-blend').getByLabel('The Devotional').click();
  await expect(card.locator('.press-blend').getByLabel('The Devotional')).toBeChecked();
  await expect(card.getByText(/It Also Has Something Of: The Devotional/)).toBeVisible();
  await card.getByRole('tab', { name: /Reading My Own Draft/ }).click();
  await card.getByLabel('Name This Version').fill('Dear Port Ellery v1');
  await card.getByRole('button', { name: 'Keep This Version' }).click();
  await expect(card.locator('.press-kept')).toContainText('Dear Port Ellery v1');
  await card.getByRole('button', { name: 'Read It' }).click();
  await expect(card.locator('.press-kept-text')).toHaveText('Dear Port Ellery, you have told yourselves the matter is closed.');
  await card.getByLabel('What struck you, reading it as a reader rather than as its writer?').fill('It talks to the town like a person.');
  await card.getByLabel('What struck you, reading it as a reader rather than as its writer?').blur();
  await card.getByText('Direct Address').click();
  const address = card.locator('.press-craft details', { hasText: 'Direct Address' });
  await address.getByLabel('Where I Used It').fill('The salutation.');
  await address.getByLabel('Where I Used It').blur();
  await expect(card.locator('.press-craft-used')).toHaveCount(1);
  if (SHOT) await page.screenshot({ path: `${SHOT}/piece-reading.png` });
});
