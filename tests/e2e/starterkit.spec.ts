import { test, expect } from '@playwright/test';
import { TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// Start From a Kit?: one choice sets up the genre, a story type, a plan and a target; a second kit mixes in.
test('a starter kit sets up a mystery, and a romance mixes in as secondary', async ({ page, request }) => {
  await page.goto(`/#t=${TOKEN}`);
  await page.getByLabel('Working Title').fill('Gull Point, From a Kit');
  await page.getByRole('button', { name: 'Set It Up First' }).click();
  const kit = page.getByRole('region', { name: 'Start From a Kit?' });
  await expect(kit).toBeVisible();
  await kit.getByRole('radio', { name: /Mystery/ }).click();
  await expect(kit).toContainText('80,000 to 90,000');
  await kit.getByLabel('Your Target, in Words').fill('85,000');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/starter-kit.png` }); }
  await kit.getByRole('button', { name: 'Use the Mystery Kit' }).click();
  await expect(page.getByText('Started from the Mystery Kit.')).toBeVisible();
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, From a Kit').id;
  const setup = await (await request.get(`/api/projects/${pid}/setup`, { headers: H })).json();
  expect(setup.setup.genres).toEqual([expect.objectContaining({ key: 'mystery', role: 'primary' })]);
  expect(setup.setup.storyTypes).toEqual([expect.objectContaining({ key: 'whydunit' })]);
  expect(setup.frameworks).toContain('save_the_cat');
  const settings = await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json();
  expect(settings).toMatchObject({ kit: 'mystery', targetWords: 85000 });
  await page.getByRole('button', { name: 'Mix In Another Kit' }).click();
  await kit.getByRole('radio', { name: /Romance/ }).click();
  await kit.getByRole('button', { name: 'Use the Romance Kit' }).click();
  await expect(page.getByText('Started from the Mystery Kit.')).toBeVisible();
  const again = await (await request.get(`/api/projects/${pid}/setup`, { headers: H })).json();
  expect(again.setup.genres.map((g: any) => [g.key, g.role])).toEqual([['mystery', 'primary'], ['romance', 'secondary']]);
});
