import { test, expect } from '@playwright/test';
import { newNovel, open, editor, heroWrite, waitSaved, TOKEN } from './helpers';

// The Sounding Board's part of New on Your Pages, and Also Called (Yolanda, 2026-12-02 and 12-03).
// The book is invented for the test; the Sounding Board here is the scripted stand-in.
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const shot = (name: string) => (process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/${name}.png` : undefined);
const CH1 = 'I turned forty the week the lamp went dark. Abel Marsh was behind the counter of the bait shop, counting hooks like they owed him money. "Morning, Birdie," he said, the way he has said it since I was six. He thinks I keep the light for the tourists. Up at Gull Point the fog came in low, and somebody had left a Coleman lantern burning on the rocks.';
const CH2 = 'The ferry did not run on Sundays. Somebody had left the shed door open again, and the gulls had found the bread.';

test('the Sounding Board reads new pages and its offers wait for her', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const make = async (title: string) => (await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title } })).json()).id as string;
  const wren = await make('Wren'), abel = await make('Abel Marsh');
  await request.post(`/api/elements/${abel}/statements`, { headers: H, data: { field: 'occupation', value: 'Runs the ferry', status: 'established' } });
  await request.patch(`/api/projects/${pid}/settings`, { headers: H, data: { foundWhen: 'scene' } });
  await request.put('/api/ai/key', { headers: H, data: { key: 'sk-test-key' } });
  await request.patch(`/api/projects/${pid}/ai`, { headers: H, data: { enabled: true, shareManuscript: true } });
  await page.reload();
  await heroWrite(page).click(); await editor(page).click();
  await page.keyboard.insertText(CH1);
  await waitSaved(page);
  const outline = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  const ch1 = outline.chapters[0].id;
  await request.patch(`/api/chapters/${ch1}/pov`, { headers: H, data: { povElementId: wren, pov: { person: 'First Person' } } });

  // Leaving the scene: the names it found, and what the Sounding Board found.
  await page.getByRole('button', { name: 'Add Scene' }).click();
  const found = page.getByRole('complementary', { name: 'New on Your Pages' });
  await expect(found).toBeVisible({ timeout: 8000 });
  await expect(found.getByRole('heading', { name: 'Your Pages Went Another Way' })).toBeVisible({ timeout: 8000 });
  await expect(found.getByText(/your plan says: Runs the ferry/i)).toBeVisible();
  await expect(found.getByRole('heading', { name: 'Your Pages Answered These' })).toBeVisible();
  await expect(found.getByText(/1 new place, 1 other name for someone you have, 1 belief one character holds, 1 thread/i)).toBeVisible();
  await expect(found.getByText(/Mentioned in passing, not people or places: Coleman\./i)).toBeVisible();
  await expect(found.getByRole('heading', { name: /Whose Eyes/i })).toHaveCount(0);
  if (shot('pr1-panel')) await page.screenshot({ path: shot('pr1-panel') });

  // Keep the Plan changes nothing.
  await found.getByRole('button', { name: 'Keep the Plan' }).click();
  await expect(found.getByRole('heading', { name: 'Your Pages Went Another Way' })).toHaveCount(0);
  const occ = await (await request.get(`/api/elements/${abel}`, { headers: H })).json();
  expect(JSON.stringify(occ)).toContain('Runs the ferry');

  // Go Through Them: everything else, grouped, with the words it came from.
  await found.getByRole('button', { name: 'Go Through Them' }).click();
  await expect(page.getByRole('heading', { name: 'Other Names for People You Have' })).toBeVisible();
  await expect(page.getByText(/From your pages.*Morning, Birdie/i)).toBeVisible();
  await expect(page.getByText('What Abel Marsh believes: About Wren: she keeps the light for the tourists')).toBeVisible();
  if (shot('pr2-list')) await page.screenshot({ path: shot('pr2-list'), fullPage: true });
  await page.getByRole('button', { name: 'Add to Also Called' }).click();
  await expect(page.getByText("Added to Wren, Also Called.")).toBeVisible();

  // Also Called on Wren's record: Birdie, with Abel as the one who uses it. She adds one of her own.
  await page.getByRole('button', { name: /^Characters/i }).first().click();
  await page.getByRole('button', { name: /^Wren/i }).first().click();
  const also = page.getByRole('region', { name: 'Also Called' });
  await expect(also.getByRole('row', { name: /Birdie Abel Marsh Every morning/i })).toBeVisible();
  await also.getByRole('button', { name: 'Add Another Name' }).click();
  await also.getByLabel('The Name').fill('The Keeper');
  await also.getByLabel('Who Uses It').selectOption({ label: 'Someone Else (Write It In)' });
  await also.getByLabel('Who', { exact: true }).fill('The town');
  await also.getByLabel('How').fill('Behind her back');
  await also.getByRole('button', { name: 'Keep This Name' }).click();
  await expect(also.getByRole('row', { name: /The Keeper The town Behind her back/i })).toBeVisible();
  await also.scrollIntoViewIfNeeded();
  if (shot('pr3-also')) await page.screenshot({ path: shot('pr3-also') });
  const ac = await (await request.get(`/api/elements/${wren}/also-called`, { headers: H })).json();
  expect(ac.map((x: any) => x.name)).toEqual(['Birdie', 'The Keeper']);

  // A chapter whose viewpoint she has not set: it asks, and offers nothing told as "I" from it.
  const ch2 = (await (await request.post(`/api/projects/${pid}/chapters`, { headers: H, data: {} })).json()).id;
  await request.post(`/api/chapters/${ch2}/scenes`, { headers: H, data: { title: 'Sunday', text: CH2 } });
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: /Sunday/i }).first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Add Scene' }).last().click();
  const f2 = page.getByRole('complementary', { name: 'New on Your Pages' });
  await expect(f2.getByRole('heading', { name: /Whose Eyes Is .* In\?/i })).toBeVisible({ timeout: 8000 });
  if (shot('pr4-eyes')) await page.screenshot({ path: shot('pr4-eyes') });
  await f2.getByRole('button', { name: 'Abel Marsh' }).click();
  await f2.getByRole('button', { name: 'Third Person Limited' }).click();
  await expect(f2.getByRole('heading', { name: /Whose Eyes/i })).toHaveCount(0);
  const cov = await (await request.get(`/api/projects/${pid}/pov`, { headers: H })).json();
  expect(cov.chapters.find((c: any) => c.id === ch2).pov.id).toBe(abel);
});
