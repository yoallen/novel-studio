import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

test('Ask Them All puts one question to several characters, and places have question sets', async ({ page, request }) => {
  await newNovel(page, 'The Death of Sabrina Sawyer');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Death of Sabrina Sawyer').id;
  for (const t of ['Nina', 'Bria', 'Nicole']) await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: t } });
  const place = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'location', title: 'The Sawyer House' } })).json();
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  await page.getByRole('button', { name: /^Characters/ }).click();
  await page.getByRole('button', { name: 'Ask Them All' }).click();
  await page.getByLabel('The Question').fill('What do you lie about most often?');
  await page.getByRole('button', { name: 'Ask Them' }).click();
  const grid = page.getByLabel('Their Answers');
  await grid.getByLabel('Nina').fill('Money.');
  await grid.getByLabel('Bria').fill('My age.');
  await grid.getByLabel('Nicole').click();
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/ask-them-all.png` }); }
  await expect.poll(async () => (await (await request.post(`/api/projects/${pid}/ask-all`, { headers: H, data: { question: 'What do you lie about most often?' } })).json()).answers.map((a: any) => a.answer).sort()).toEqual(['', 'Money.', 'My age.']);
  await request.post(`/api/elements/${place.id}/interview`, { headers: H, data: { set: 'senses' } });
  const sets = await (await request.get('/api/interview-sets?kind=location', { headers: H })).json();
  expect(sets.map((s: any) => s.name)).toEqual(['A Place Through the Senses', 'What the Place Remembers']);
});
