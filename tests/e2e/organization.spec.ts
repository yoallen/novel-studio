import { test, expect } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';

const nav = (p: import('@playwright/test').Page) => p.getByRole('navigation', { name: 'Views' });
const h = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// The Story Brain is organized for a writer: worldbuilding only when the book has it, questions answered where
// they are marked answered, connections that read the right way round, and a Story Trail in plain words.
test('Story Brain lists, answering a question, a readable connection, and the Story Trail', async ({ page, request }) => {
  await newNovel(page, 'Organized Book');
  const projects = await (await request.get('/api/projects', { headers: h })).json();
  const pid = projects.find((p: any) => p.title === 'Organized Book').id;
  await request.post(`/api/projects/${pid}/capture`, { headers: h, data: { text: 'Why does the garden matter?', kind: 'question' } });
  const scene = await (await request.post(`/api/projects/${pid}/elements`, { headers: h, data: { kind: 'scene_plan', title: 'Opening image' } })).json();
  void scene;

  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  const kinds = page.getByRole('complementary', { name: 'Story Brain Sections' });
  await expect(kinds.getByRole('button', { name: /^Scene Cards/i })).toBeVisible();
  await kinds.getByRole('button', { name: 'Show Every Kind' }).click();
  await expect(kinds.getByRole('button', { name: /^Acts/i })).toBeVisible();
  // A contemporary book never sees the worldbuilding kinds.
  await expect(kinds.getByRole('button', { name: /^Magic and Powers/i })).toHaveCount(0);

  // "Answered" asks for the answer right there, and the answer is kept on the question.
  await kinds.getByRole('button', { name: /^Questions and Ideas/i }).click();
  await expect(page.getByRole('tab', { name: /^\d+\s*Ideas \(0\)$/i })).toBeVisible();
  await page.getByRole('button', { name: 'Answered', exact: true }).first().click();
  await page.getByLabel('The Answer').fill('It is all she still controls.');
  await page.getByRole('button', { name: 'Mark Answered' }).click();
  await page.getByRole('tab', { name: /^Answered/i }).click();
  await page.getByRole('button', { name: 'Why does the garden matter?' }).click();
  await expect(page.getByRole('group', { name: 'Where This Question Stands' }).getByRole('button', { name: 'Answered' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.st[data-s="established"]', { hasText: 'It is all she still controls.' })).toBeVisible();

  // A place connects to a scene, read from the place: "is where ... happens".
  await kinds.getByRole('button', { name: /^Places/i }).click();
  await page.getByLabel('New Place').fill("Miss Francine's garden");
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('tab', { name: /Notes and Connections/i }).click();
  await page.getByLabel('Relationship').selectOption('located_at|back');
  await page.getByLabel('Connect To').selectOption({ label: 'Opening image' });
  await expect(page.locator('.link-reads')).toContainText("Miss Francine's garden is where Opening image happens");
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.locator('.conn-verb')).toHaveText("Miss Francine's garden is where … happens");

  // The Story Trail says it in words, and an undone change is plainly not in effect.
  await nav(page).getByRole('button', { name: 'Story Trail' }).click();
  const row = page.locator('.trail-row').filter({ hasText: "Connected: Opening image happens at Miss Francine's garden" });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /^Undo/i }).click();
  await expect(page.locator('.trail-row.undone').filter({ hasText: 'Connected: Opening image' })).toContainText('Not in effect');
  await expect(page.locator('.trail-row').first()).toContainText('Undid: Connected');
  await expect(page.locator('.trail-row').first().getByRole('button', { name: /Put back/i })).toBeVisible();
});

test('Settings: one Save, a confirmation beside it, and the name from About you', async ({ page, request }) => {
  await request.patch('/api/author-profile', { headers: h, data: { about: { name: 'Dana', asked: true } } });
  await newNovel(page, 'Settings Book');
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('tab', { name: /Writing/i }).click();
  await expect(page.getByLabel('The marker for what is yours to write or decide')).toHaveValue("Dana, it's on you now");
  await expect(page.getByText('{author}')).toHaveCount(0);
  await page.getByRole('tab', { name: /This Novel/i }).click();
  await page.getByLabel('Target Length in Words (Optional)').fill('90000');
  const bar = page.getByRole('region', { name: 'Save Settings' });
  await expect(bar.getByRole('status')).toHaveText('You have changes not saved yet.');
  await bar.getByRole('button', { name: 'Save Settings' }).click();
  await expect(bar.getByRole('status')).toContainText('Saved at');
  await page.reload();
  await nav(page).getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Target Length in Words (Optional)')).toHaveValue('90000');
});
