import { test, expect, Page } from '@playwright/test';
import { TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const SHOT = process.env.SHOT_DIR;
const views = (p: Page) => p.getByRole('navigation', { name: 'Views' });

async function start(page: Page, kind: 'A Publication' | 'A Nonfiction Book', title: string) {
  await page.goto('/#t=' + TOKEN);
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Start a Project' }) });
  await form.getByLabel(kind).check();
  await form.getByLabel('Working Title').fill(title);
  await form.getByRole('button', { name: 'Start Writing' }).click();
  await expect(page.getByRole('complementary', { name: 'Binder' })).toBeVisible();
}

test('a publication: the article card, the fact-check list, Editorial Calendar, and the email export', async ({ page }) => {
  await start(page, 'A Publication', 'The Port Ellery Packet');
  await expect(page.locator('.ProseMirror')).toHaveAttribute('contenteditable', 'true');
  await page.locator('.ProseMirror').click();
  await page.keyboard.type('The boat was in the cove at first light. The tide table is at https://example.org/tides today.');
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 15_000 });
  const card = page.getByRole('complementary', { name: 'The Article Card' });
  // The card opens beside the page on its own; the button above the page says so.
  await expect(page.getByRole('button', { name: 'Hide the Article Card' })).toBeVisible();
  await card.getByRole('tab', { name: /The Piece/ }).click();
  await card.getByLabel('Headline').fill('The Boat That Came Home');
  await card.getByLabel('Dek').fill('Twelve years after Eli Vega drowned, his boat is back in the cove.');
  await card.getByRole('tab', { name: /What Kind of Piece/ }).click();
  await card.getByRole('combobox', { name: 'Kind of Piece', exact: true }).selectOption({ label: 'The Feature' });
  await expect(page.getByLabel('Piece Title')).toHaveValue('The Boat That Came Home');
  await expect(page.getByRole('complementary', { name: 'Binder' })).toContainText('The Boat That Came Home');
  await expect(card).toContainText('Opens on a scene or a person');
  if (SHOT) await page.screenshot({ path: `${SHOT}/article-card.png` });
  await card.getByRole('tab', { name: /Sources and Facts/ }).click();
  await card.getByRole('button', { name: 'Add a Quote' }).click();
  await card.getByLabel('The Quote, Word for Word').fill('That boat went down.');
  await card.getByLabel('Who Said It').fill('Cyrus Hale');
  await card.getByLabel('Who Said It').blur();
  const list = card.locator('.press-check');
  await expect(list).toContainText('Confirm it with Cyrus Hale, word for word.');
  await expect(list).toContainText('https://example.org/tides');
  await list.getByRole('button', { name: 'I Checked It' }).click();
  await expect(list).not.toContainText('https://example.org/tides');
  if (SHOT) await page.screenshot({ path: `${SHOT}/fact-check.png` });
  await card.getByRole('tab', { name: /This Issue/ }).click();
  await card.getByLabel('Date').fill('2024-10-15');
  await card.getByLabel('Subject Line').fill('The boat came home.');
  await card.getByLabel('Subject Line').blur();
  await views(page).getByRole('button', { name: 'Editorial Calendar' }).click();
  const cal = page.locator('.press-calendar');
  await expect(cal).toContainText('October 15, 2024');
  await expect(cal).toContainText('The Boat That Came Home');
  await cal.getByLabel('A New Department').fill('Harbor Notes');
  await cal.getByRole('button', { name: 'Add Department' }).click();
  await expect(cal.locator('.dept-list')).toContainText('Harbor Notes');
  if (SHOT) await page.screenshot({ path: `${SHOT}/calendar.png`, fullPage: true });
  await views(page).getByRole('button', { name: 'Import and Export' }).click();
  await page.getByRole('tab', { name: 'Send Something Out' }).click();
  await expect(page.getByRole('combobox', { name: 'Format' }).locator('option', { hasText: 'Email Newsletter (.html)' })).toHaveCount(1);
});

test('a nonfiction book: the chapter card, The Back of the Book, and The Book Proposal', async ({ page, request }) => {
  await start(page, 'A Nonfiction Book', 'Keeping the Light');
  const binder = page.getByRole('complementary', { name: 'Binder' });
  await expect(binder).toContainText('Section 1');
  await page.getByRole('button', { name: 'Chapter Card' }).click();
  const card = page.getByRole('complementary', { name: 'The Chapter Card' });
  await card.getByLabel("The Chapter's Promise").fill('You will know how a keeper reads the sea for weather.');
  await card.getByLabel('Summary').fill('One October day at the light.');
  await card.getByLabel('Summary').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/chapter-card.png` });
  await views(page).getByRole('button', { name: 'The Back of the Book' }).click();
  const back = page.locator('.press-back');
  await back.getByRole('region', { name: 'Real People' }).getByRole('button', { name: 'Add a Person' }).click();
  await back.getByLabel('Their Real Name').fill('A fisherman');
  await back.getByLabel('On the Page As').fill('a man who fishes the north cove');
  await back.getByLabel('On the Page As').blur();
  if (SHOT) await page.screenshot({ path: `${SHOT}/back-of-book.png`, fullPage: true });
  await views(page).getByRole('button', { name: 'The Pitch Kit' }).click();
  const prop = page.getByRole('region', { name: 'The Book Proposal' });
  await expect(prop).toContainText('One October day at the light.');
  if (SHOT) { await prop.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOT}/proposal.png` }); }
  const projects = await (await request.get('/api/projects', { headers: H })).json();
  const pid = projects.find((p: any) => p.title === 'Keeping the Light').id;
  const people = await (await request.get(`/api/projects/${pid}/press/realPeople`, { headers: H })).json();
  expect(people[0]).toMatchObject({ name: 'A fisherman', appearsAs: 'a man who fishes the north cove' });
});
