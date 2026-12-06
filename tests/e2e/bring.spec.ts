import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';

const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('she brings two characters from an older novel into a clean one, chosen one by one, and one undo takes them back', async ({ page, request }) => {
  // The older, cluttered novel.
  const post = (u: string, d: unknown) => request.post(u, { headers: H, data: d }).then((r) => r.json());
  const old = await post('/api/projects', { title: 'The Harbor Master', useDefaults: true });
  const marisol = await post(`/api/projects/${old.id}/elements`, { kind: 'character', title: 'Marisol Vega' });
  const ana = await post(`/api/projects/${old.id}/elements`, { kind: 'character', title: 'Ana Ruiz' });
  await post(`/api/projects/${old.id}/elements`, { kind: 'character', title: 'Cyrus Hale' });
  const port = await post(`/api/projects/${old.id}/elements`, { kind: 'location', title: 'Port Ellery' });
  await post(`/api/elements/${marisol.id}/statements`, { field: 'role', value: 'Protagonist', status: 'established', speaker: { kind: 'author' } });
  await post(`/api/elements/${marisol.id}/statements`, { field: 'want', value: 'To learn who sent the boat', status: 'developing', speaker: { kind: 'author' } });
  await post(`/api/projects/${old.id}/links`, { fromId: marisol.id, toId: port.id, relation: 'located_at' });

  // The clean new novel already has its own Marisol.
  await newNovel(page, 'The Keeper of Gull Point');
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: /^Characters/i }).click();
  await page.getByLabel('New Character').fill('Marisol Vega');
  await page.getByRole('button', { name: 'Add Character' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Marisol Vega');
  await page.getByRole('button', { name: /^Characters/i }).click();

  await page.getByRole('button', { name: 'Bring From Another Novel' }).click();
  const dlg = page.getByRole('dialog', { name: 'Bring characters from another novel' });
  await dlg.getByLabel('From Which Novel?').selectOption({ label: 'The Harbor Master' });
  await expect(dlg.getByText('Cyrus Hale')).toBeVisible();
  await expect(dlg.getByText(/^Already here: Marisol Vega\./i)).toBeVisible();
  await expect(dlg.getByText('Connections stay behind, because the records they point to are in the other novel.')).toBeVisible();
  await expect(dlg.getByText('Port Ellery', { exact: true })).toHaveCount(0); // only records of the same kind
  await dlg.getByRole('checkbox', { name: /Marisol Vega/i }).check();
  await dlg.getByRole('checkbox', { name: /Ana Ruiz/i }).check();
  await dlg.getByRole('button', { name: 'Bring 2 characters' }).click();
  await expect(dlg).toHaveCount(0);

  const done = page.locator('.bring-done');
  await expect(done).toContainText('Brought 2 characters from The Harbor Master.');
  // Nothing opened by itself; each new name opens its record.
  await expect(page.getByRole('heading', { name: 'Characters', level: 1 })).toBeVisible();
  await done.getByRole('button', { name: 'Marisol Vega' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Marisol Vega');
  await expect(page.getByText(/^Brought from The Harbor Master on /i)).toBeVisible();
  await expect(page.getByRole('tabpanel').getByText('Protagonist')).toBeVisible();
  await expect(page.getByText('From The Harbor Master').first()).toBeVisible();

  // One step in the Story Trail; one undo removes both, and the older novel is untouched.
  const me = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point');
  await nav(page).getByRole('button', { name: 'Story Trail' }).click();
  await page.getByRole('button', { name: 'Undo: Brought 2 characters from The Harbor Master' }).click();
  await expect(page.getByText('Undid: Brought 2 characters from The Harbor Master').first()).toBeVisible();
  const left = await (await request.get(`/api/projects/${me.id}/elements`, { headers: H })).json();
  expect(left.filter((e: any) => e.kind === 'character').map((e: any) => e.title)).toEqual(['Marisol Vega']);
  const theirs = await (await request.get(`/api/projects/${old.id}/elements`, { headers: H })).json();
  expect(theirs.filter((e: any) => e.kind === 'character')).toHaveLength(3);
  expect(theirs.find((e: any) => e.id === ana.id)?.title).toBe('Ana Ruiz');
});
