import { test, expect, Page } from '@playwright/test';
import { newNovel } from './helpers';

const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('the collaborator stays off until she turns it on; its suggestions wait for her', async ({ page }) => {
  await newNovel(page, 'Collaborator Test');
  await nav(page).getByRole('button', { name: /Conversations/i }).click();
  await page.getByRole('button', { name: 'Start a New One' }).click();
  await expect(page.getByText(/Sounding Board is not set up/i)).toBeVisible();

  await page.getByRole('button', { name: 'Turn It On in Settings' }).click();
  await page.getByRole('tab', { name: /The Sounding Board/i }).click();
  const section = page.getByRole('region', { name: 'The Sounding Board' });
  await section.getByLabel('Claude API Key').fill('sk-test-key');
  await section.getByRole('button', { name: 'Use This Key' }).click();
  await expect(section.getByText('Your key is set.')).toBeVisible();
  await expect(section.getByLabel(/Also share the prose/i)).toBeDisabled();
  await section.getByLabel(/Use the Sounding Board with Collaborator Test/i).click();
  await expect(section.getByLabel(/Use the Sounding Board with Collaborator Test/i)).toBeChecked();
  await expect(section.getByLabel(/Also share the prose/i)).toBeEnabled();

  await nav(page).getByRole('button', { name: /Conversations/i }).click();
  const form0 = page.getByRole('form', { name: 'Ask the Sounding Board' });
  const listed = page.getByRole('button', { name: /Conversation, /i }).first();
  await expect(form0.or(listed)).toBeVisible();
  if (!(await form0.isVisible())) await listed.click();
  const form = page.getByRole('form', { name: 'Ask the Sounding Board' });
  // Each way to ask says what it gives, on screen.
  await expect(form.getByText('A creative partner who asks one question at a time.')).toBeVisible();
  await expect(form.getByRole('radio', { name: 'Teach It' })).toHaveAccessibleDescription(/A full explanation/);
  await form.getByLabel('Teach It').check();
  await form.getByLabel('Ask the Sounding Board').fill('How do I show grief without saying it?');
  await form.getByRole('button', { name: 'Ask' }).click();
  await expect(page.getByText(/You asked: How do I show grief without saying it\?/i)).toBeVisible();
  await expect(page.getByText(/Teach It/i).first()).toBeVisible();
  await expect(form.getByRole('status')).toContainText('One suggestion is waiting for you. Nothing was decided.');
  // The link opens Suggestions waiting, where the question waits for her yes. It is not one of her questions yet.
  await form.getByRole('button', { name: 'Look at it in Suggestions waiting' }).click();
  await expect(page.getByRole('heading', { name: 'Suggestions Waiting', level: 1 })).toBeVisible();
  await expect(page.getByText('New question: What does the silence cost him?')).toBeVisible();
});

test('Ask about this scene opens a focused conversation', async ({ page }) => {
  await newNovel(page, 'Ask Scene Test');
  await page.locator('.hero').getByRole('button', { name: 'Write' }).click();
  await page.getByRole('button', { name: 'Ask About This Scene' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('About the scene');
});
