import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('Archetypes shows each character through three lenses and asks questions when they meet', async ({ page, request }) => {
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const add = async (title: string, lenses: Record<string, string>) => {
    const e = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title } })).json();
    for (const [field, value] of Object.entries(lenses)) await request.post(`/api/elements/${e.id}/statements`, { headers: H, data: { field, value, status: 'established' } });
  };
  await add('Marisol', { archetype: 'The Caregiver', enneagram: 'Type 2, Being Needed', story_roles: 'Hero' });
  await add('Eli', { archetype: 'The Rebel', enneagram: 'Type 6, Staying Safe', story_roles: 'Shapeshifter' });
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: 'Archetypes', exact: true }).click();
  const cast = page.getByRole('region', { name: 'Your Cast' });
  await expect(cast).toContainText('The Caregiver, wanting to protect and care for others');
  await expect(cast).toContainText('Under pressure, Eli slides toward Type 3, Shining');
  const meet = page.getByRole('region', { name: 'When They Meet' });
  await expect(meet).toContainText('Marisol and Eli');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/archetypes.png` }); }
  await meet.getByRole('button', { name: 'Keep This Question' }).first().click();
  await expect(meet.getByText('Kept.')).toBeVisible();
});
