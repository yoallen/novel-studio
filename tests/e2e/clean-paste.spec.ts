import { test, expect } from '@playwright/test';
import { newNovel, editor, heroWrite, waitSaved, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN };

// Clean paste (Yolanda, 2026-12-03): nothing invisible comes onto the page with what she pastes.
test('pasted text comes onto the page without invisible characters', async ({ page, request }) => {
  await newNovel(page, 'Clean Paste');
  await heroWrite(page).click(); await editor(page).click();
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'The​ rain fell on the﻿ lamp room.');
    dt.setData('text/html', '<p>The​ rain fell on the﻿ lamp room.</p>');
    document.querySelector('.ProseMirror')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(editor(page)).toContainText('The rain fell on the lamp room.');
  await waitSaved(page);
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Clean Paste').id;
  const sid = (await (await request.get(`/api/projects/${pid}/outline`, { headers: H })).json()).chapters[0].scenes[0].id;
  const scene = await (await request.get(`/api/scenes/${sid}`, { headers: H })).json();
  expect(JSON.stringify(scene)).not.toMatch(/\\u200b|\\u202f|\\ufeff|[​ ﻿]/i);
});
