import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// Companion novels: two books share an event; each says how it tells it.
test('two books join as companions and each tells a shared event its own way', async ({ page, request }) => {
  await request.post('/api/projects', { headers: H, data: { title: 'The Harbor Master, Companion' } });
  await newNovel(page, 'Gull Point, Companion');
  const all = await (await request.get('/api/projects', { headers: H })).json();
  const keeper = all.find((p: any) => p.title === 'Gull Point, Companion').id, harbor = all.find((p: any) => p.title === 'The Harbor Master, Companion').id;
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: 'Companion Novels', exact: true }).click();
  await page.getByLabel('Join a Companion Book').selectOption({ label: 'The Harbor Master, Companion' });
  await page.getByRole('button', { name: 'Join as Companions' }).click();
  await page.getByLabel('A Shared Event').fill('The night Eli drowned');
  await page.getByLabel('When (Optional)').fill('October 2012');
  await page.getByRole('button', { name: 'Add the Event' }).click();
  await page.getByLabel('How Gull Point, Companion Tells "The night Eli drowned"').selectOption('tells');
  const where = page.getByLabel('Where and How, in Gull Point, Companion');
  await where.fill('Chapter 9, as a memory. She told him to go if he wanted to.');
  await where.blur();
  // The other book tells it too, from its side.
  const ev = (await (await request.get(`/api/projects/${harbor}/companions`, { headers: H })).json()).events[0];
  await expect.poll(async () => (await (await request.get(`/api/projects/${harbor}/companions`, { headers: H })).json()).events[0].tellings[keeper]?.where).toContain('Chapter 9');
  await request.patch(`/api/projects/${harbor}/shared-events/${ev.id}`, { headers: H, data: { telling: { mode: 'tells', where: 'Chapter 1. He hears the mayday on the harbor radio and does not launch the boat.' } } });
  await page.getByRole('button', { name: 'Style Sheet', exact: true }).click();
  await page.getByRole('button', { name: 'Companion Novels', exact: true }).click();
  await expect(page.getByRole('table')).toContainText('He hears the mayday');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/companions.png` }); }
});
