import { test, expect } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };

// Read Aloud: a narrator, a voice of their own for each character, a sample before choosing, kept with the novel.
test('Read Aloud lets her choose a narrator and a voice per character, grouped by accent', async ({ page, request }) => {
  await page.addInitScript(() => {
    const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name });
    const list = [v('Microsoft Aria', 'en-US'), v('Microsoft Ezinne', 'en-NG'), v('Microsoft Sonia', 'en-GB'), v('Google Hindi English', 'en-IN', false)];
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => list });
    (window as any).__spoken = [];
    (window as any).SpeechSynthesisUtterance = class { text: string; voice: any = null; rate = 1; onend: any; onerror: any; onboundary: any; constructor(t: string) { this.text = t; } };
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (u: SpeechSynthesisUtterance) => (window as any).__spoken.push([u.text, u.voice?.name ?? '']) });
  });
  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const eli = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Eli' } })).json();
  const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  const sc = await (await request.post(`/api/chapters/${o.chapters[0].id}/scenes`, { headers: H, data: { title: 'The Stair', text: 'The wind rose.\n“The lamp needed me,” Eli said.' } })).json();
  await page.reload();
  await page.evaluate((id) => sessionStorage.setItem('x', id), sc.id);
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'The Stair' }).first().click().catch(() => {});
  await page.getByRole('button', { name: 'Read It Back' }).click();
  await page.getByRole('button', { name: 'Choose Voices' }).click();
  const narrator = page.getByLabel("The Narrator's Voice");
  await expect(narrator.locator('optgroup[label="English (Nigeria)"]')).toHaveCount(1);
  await expect(narrator.locator('option', { hasText: 'Hindi English (online)' })).toHaveCount(1);
  await narrator.selectOption('Microsoft Sonia');
  await page.getByLabel("Eli's Voice").selectOption('Microsoft Ezinne');
  await expect(page.getByText('speaks on this page')).toBeVisible();
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).readAloud).toEqual({ narrator: 'Microsoft Sonia', cast: { [eli.id]: 'Microsoft Ezinne' } });
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/read-aloud-voices.png` }); }
  await page.getByRole('button', { name: 'Read the Scene' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__spoken)).toEqual([['The wind rose.', 'Microsoft Sonia'], ['“The lamp needed me,”', 'Microsoft Ezinne'], [' Eli said.', 'Microsoft Sonia']]);
});
