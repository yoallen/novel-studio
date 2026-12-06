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
  const eli = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol Vega' } })).json();
  const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  const sc = await (await request.post(`/api/chapters/${o.chapters[0].id}/scenes`, { headers: H, data: { title: 'The empty boat', text: 'The wind rose.\n“Tide doesn’t care,” Marisol said.' } })).json();
  await page.reload();
  await page.evaluate((id) => sessionStorage.setItem('x', id), sc.id);
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'The empty boat' }).first().click().catch(() => {});
  await page.getByRole('button', { name: 'Read It Back' }).click();
  await page.getByRole('button', { name: 'Choose Voices' }).click();
  const narrator = page.getByLabel("The Narrator's Voice");
  await expect(narrator.locator('optgroup[label="English (Nigeria)"]')).toHaveCount(1);
  await expect(narrator.locator('option', { hasText: 'Hindi English (online)' })).toHaveCount(1);
  await narrator.selectOption('Microsoft Sonia');
  await page.getByLabel("Marisol Vega's Voice").selectOption('Microsoft Ezinne');
  await expect(page.getByText('speaks on this page')).toBeVisible();
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).readAloud).toEqual({ narrator: 'Microsoft Sonia', cast: { [eli.id]: 'Microsoft Ezinne' } });
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/read-aloud-voices.png` }); }
  await page.getByRole('button', { name: 'Read the Scene' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__spoken)).toEqual([['The wind rose.', 'Microsoft Sonia'], ['“Tide doesn’t care,”', 'Microsoft Ezinne'], [' Marisol said.', 'Microsoft Sonia']]);
});

// Online voices: connect a service with her own key, choose its voices, and hear them mixed with the computer's.
// The voice services are never reached: the window's calls to the program are answered here.
test('online voices from Microsoft Azure join the lists and read alongside the computer voices', async ({ page, request }) => {
  await page.addInitScript(() => {
    const v = (name: string, lang: string) => ({ name, lang, localService: true, default: false, voiceURI: name });
    const list = [v('Microsoft Aria', 'en-US')];
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => list });
    (window as any).__spoken = [];
    (window as any).SpeechSynthesisUtterance = class { text: string; voice: any = null; rate = 1; onend: any; onerror: any; onboundary: any; constructor(t: string) { this.text = t; } };
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (u: any) => { (window as any).__spoken.push([u.text, u.voice?.name ?? '']); setTimeout(() => u.onend?.(), 5); } });
    (window as any).Audio = class { src: string; playbackRate = 1; onended: any; onerror: any; constructor(s: string) { this.src = s; } play() { (window as any).__spoken.push(['audio', new TextDecoder().decode(Uint8Array.from(atob(this.src.split(',')[1]!), (c) => c.charCodeAt(0)))]); setTimeout(() => this.onended?.(), 5); return Promise.resolve(); } pause() {} };
  });
  let connected = false;
  const sent: { voice: string; text: string }[] = [];
  await page.route('**/api/voices/online', (r) => r.fulfill({ json: connected
    ? { azure: { connected: true, region: 'eastus' }, elevenlabs: { connected: false }, errors: [], voices: [{ id: 'azure:pt-PT-RaquelNeural', provider: 'azure', name: 'Raquel', accent: 'Portuguese (Portugal)', gender: 'Female', about: '' }, { id: 'azure:en-NG-EzinneNeural', provider: 'azure', name: 'Ezinne', accent: 'English (Nigeria)', gender: 'Female', about: '' }] }
    : { azure: { connected: false, region: null }, elevenlabs: { connected: false }, errors: [], voices: [] } }));
  await page.route('**/api/voices/keys', async (r) => { const b = r.request().postDataJSON(); connected = !!b.azure; await r.fulfill({ json: { azure: { connected, region: 'eastus' }, elevenlabs: { connected: false }, kept: true } }); });
  await page.route('**/api/voices/speak', async (r) => { const b = r.request().postDataJSON(); sent.push(b); await r.fulfill({ json: { audio: Buffer.from(`${b.voice}|${b.text}`).toString('base64'), type: 'audio/mpeg' } }); });

  await newNovel(page, 'The Keeper of Gull Point');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'The Keeper of Gull Point').id;
  const avery = await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind: 'character', title: 'Marisol Vega' } })).json();
  const o = await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json();
  await request.post(`/api/chapters/${o.chapters[0].id}/scenes`, { headers: H, data: { title: 'The lamp at dusk', text: 'The fog came in.\n“Tide doesn’t care,” Marisol said.' } });
  await page.reload();
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'The lamp at dusk' }).first().click().catch(() => {});
  await page.getByRole('button', { name: 'Read It Back' }).click();
  await page.getByRole('button', { name: 'Choose Voices' }).click();
  await page.getByRole('button', { name: 'Connect Online Voices' }).click();
  await expect(page.getByText('only the passage being read goes', { exact: false }).or(page.getByText('the passage being read is sent to that service', { exact: false }))).toBeVisible();
  await expect(page.getByText('this program is not affiliated with either', { exact: false })).toBeVisible();
  const az = page.getByRole('region', { name: 'Microsoft Azure' });
  await az.getByLabel('Key').fill('az-key-123456');
  await az.getByLabel('Region').fill('eastus');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1100 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/read-aloud-connect.png` }); }
  await az.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Microsoft Azure is connected' })).toBeVisible();
  await expect(az.getByText('Connected, region eastus.')).toBeVisible();
  const voice = page.getByLabel("Marisol Vega's Voice");
  await expect(voice.locator('optgroup[label="Portuguese (Portugal), from Microsoft Azure"]')).toHaveCount(1);
  await voice.selectOption('azure:pt-PT-RaquelNeural');
  await expect.poll(async () => (await (await request.get(`/api/projects/${pid}/settings`, { headers: H })).json()).readAloud?.cast).toEqual({ [avery.id]: 'azure:pt-PT-RaquelNeural' });
  await expect(page.getByText('Follow Along marks the passage being read', { exact: false })).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/read-aloud-online.png` });
  await page.getByRole('button', { name: 'Read the Scene' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__spoken)).toEqual([
    ['The fog came in.', ''],
    ['audio', 'azure:pt-PT-RaquelNeural|“Tide doesn’t care,”'],
    [' Marisol said.', ''],
  ]);
  expect(sent).toEqual([{ voice: 'azure:pt-PT-RaquelNeural', text: '“Tide doesn’t care,”' }]);
});
