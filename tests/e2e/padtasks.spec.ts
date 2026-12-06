import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Scratch Pad: chosen words become a task with a due date or get a label; tasks due today show on Where Was I?
test('words on the pad become a task and a label, and a task due today shows on Where Was I?', async ({ page, request }) => {
  await newNovel(page, 'Gull Point, The Pad');
  await nav(page).getByRole('button', { name: 'The Writing Room' }).click();
  await page.getByRole('button', { name: 'Scratch Pad' }).click();
  await page.getByRole('button', { name: 'New Entry' }).click();
  const pad = page.locator('.pad-entry textarea').first();
  await expect(pad).toBeFocused();
  const words = 'Check whether Eli’s compass shows up again before the Finale.';
  await page.keyboard.insertText(`The fog chapter is too quiet before the harbor inquest. ${words} Also: good callback to the lamp at dusk.`);
  const choose = async (part: string) => {
    await pad.evaluate((t: HTMLTextAreaElement, p: string) => { const i = t.value.indexOf(p); t.focus(); t.setSelectionRange(i, i + p.length); }, part);
    await pad.evaluate((t: HTMLTextAreaElement, p: string) => { const i = t.value.indexOf(p); t.setSelectionRange(i, i + p.length); t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); }, part);
  };
  await choose(words);
  const menu = page.getByRole('menu', { name: 'With the Words You Chose' });
  await menu.getByRole('menuitem', { name: 'Make It a Task' }).click();
  await menu.getByLabel('Due').fill(today());
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/pad-menu.png` }); }
  await menu.getByRole('button', { name: 'Add the Task' }).click();
  await expect(page.getByRole('list', { name: 'Tasks and Labels From This Entry' })).toContainText('Task, due');
  await choose('good callback to the lamp at dusk');
  await menu.getByRole('menuitem', { name: 'Give It a Label' }).click();
  await menu.getByLabel('Label').fill('Finale');
  await menu.getByRole('button', { name: 'Add the Label' }).click();
  await expect(page.getByRole('list', { name: 'Tasks and Labels From This Entry' })).toContainText('Label: Finale');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/pad-marks.png` });
  await page.getByRole('button', { name: 'My Tasks (1)' }).click();
  await expect(page.getByRole('region', { name: 'My Tasks' })).toContainText(words);
  await expect(page.getByRole('region', { name: 'My Tasks' })).toContainText('Due today.');
  await page.getByRole('button', { name: 'Labels (1)' }).click();
  await page.getByRole('button', { name: 'Finale ×1' }).click();
  await expect(page.getByRole('list', { name: 'Notes Labeled Finale' })).toContainText('good callback to the lamp at dusk');
  // Where Was I? shows the task due today; ticking it done takes it off.
  await nav(page).getByRole('button', { name: /Where Was I/ }).click();
  const due = page.getByRole('region', { name: 'Tasks Due Today' });
  await expect(due).toContainText(words);
  if (process.env.SHOT_DIR) { await due.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/tasks-due.png` }); }
  await due.getByRole('checkbox').check();
  await expect(due).toHaveCount(0);
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, The Pad').id;
  const marks = await (await request.get(`/api/projects/${pid}/pad/marks`, { headers: H })).json();
  expect(marks.find((m: any) => m.kind === 'task').done_at).toBeTruthy();
});
