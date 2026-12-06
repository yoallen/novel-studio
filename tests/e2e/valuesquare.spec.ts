import { test, expect, Page } from '@playwright/test';
import { newNovel, TOKEN } from './helpers';
const H = { 'x-studio-token': TOKEN, 'content-type': 'application/json' };
const nav = (p: Page) => p.getByRole('navigation', { name: 'Views' });

// The Braid and the Value Square: storylines as threads with a gold knot where one scene moves two; one
// storyline's scenes at the four corners of its value, placed only by the depth she chose.
test('storylines read as a braid, and each opens its Value Square', async ({ page, request }) => {
  await newNovel(page, 'Gull Point, The Square');
  const pid = (await (await request.get('/api/projects', { headers: H })).json()).find((p: any) => p.title === 'Gull Point, The Square').id;
  const el = async (kind: string, title: string) => (await (await request.post(`/api/projects/${pid}/elements`, { headers: H, data: { kind, title } })).json());
  const say = (id: string, field: string, value: string) => request.post(`/api/elements/${id}/statements`, { headers: H, data: { field, value, status: 'established' } });
  const link = (a: string, b: string) => request.post(`/api/projects/${pid}/links`, { headers: H, data: { fromId: a, toId: b, relation: 'advances' } });
  const A = await el('storyline', 'Who sent the boat'), B = await el('storyline', 'Marisol and Ana'), C = await el('storyline', "Cyrus's debt");
  await say(A.id, 'letter', 'A'); await say(B.id, 'letter', 'B'); await say(C.id, 'letter', 'C');
  await say(A.id, 'values', 'Trust');
  for (const [f, v] of <[string, string][]>[['value_positive', 'Trust'], ['value_contrary', 'Doubt'], ['value_contradictory', 'Betrayal'], ['value_negation', 'Trusting no one, not even herself, and calling it keeping watch']]) await say(A.id, f, v);
  const cards: [string, string, string, string | null, string[]][] = [
    ['The lamp at dusk', 'Trust in Cyrus +', 'Trust in Cyrus +', 'The Positive', ['A', 'B']],
    ['The empty boat', 'Safety +', 'Safety -', null, ['A']],
    ['Ana at the door', 'Hope -', 'Hope +', null, ['B']],
    ['Cyrus at the harbor office', 'Trust in Cyrus +', 'Trust: doubt -', 'The Contrary', ['A']],
    ['The clinic at night', 'Hope +', 'Hope -', null, ['B']],
    ['The harbor inquest', 'Trust in Cyrus -', 'Trust in Cyrus -', null, ['A', 'C']],
    ['The logbook', 'Trust: doubt -', 'Trust: betrayal -', 'The Contradictory', ['A']],
  ];
  const ids = { A: A.id, B: B.id, C: C.id } as Record<string, string>;
  for (const [title, start, end, depth, lines] of cards) {
    const cd = await (await request.post(`/api/projects/${pid}/cards`, { headers: H, data: { title } })).json();
    await say(cd.id, 'value_start', start); await say(cd.id, 'value_end', end);
    if (depth) await request.patch(`/api/elements/${cd.id}`, { headers: H, data: { attrs: { depth_end: depth } } });
    for (const l of lines) await link(cd.id, ids[l]!);
  }
  await nav(page).getByRole('button', { name: 'Narrative Zoom' }).click();
  await page.getByRole('tab', { name: 'Storylines' }).click();
  await expect(page.getByRole('button', { name: 'The Braid' })).toHaveAttribute('aria-pressed', 'true');
  const braid = page.getByRole('img', { name: /3 storylines through \d+ scenes/ });
  await expect(braid).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open The harbor inquest' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'What the Braid Shows' })).toContainText('The harbor inquest');
  if (process.env.SHOT_DIR) { await page.setViewportSize({ width: 1440, height: 1000 }); await braid.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT_DIR}/braid.png`, fullPage: false }); }
  await page.getByRole('region', { name: "Each Storyline's Value Square" }).getByRole('button', { name: 'A: Who sent the boat' }).click();
  const sq = page.getByRole('dialog', { name: 'The Value Square' });
  await expect(sq.getByRole('region', { name: 'The Positive' })).toContainText('The lamp at dusk');
  await expect(sq.getByRole('region', { name: 'The Contrary' })).toContainText('Cyrus at the harbor office');
  await expect(sq.getByRole('region', { name: 'The Contradictory' })).toContainText('The logbook');
  await expect(sq.getByRole('region', { name: 'The Negation of the Negation' })).toContainText('No scene stands here yet.');
  await expect(sq.getByRole('region', { name: 'Not Placed Yet' })).toContainText('The harbor inquest');
  await expect(sq).toContainText('No scene reaches the last corner yet.');
  if (process.env.SHOT_DIR) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOT_DIR}/value-square.png` }); await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: `${process.env.SHOT_DIR}/value-square-narrow.png` }); await page.setViewportSize({ width: 1440, height: 1000 }); }
  // A scene in the square opens its card.
  await sq.getByRole('button', { name: 'The logbook' }).click();
  await expect(sq).toHaveCount(0);
  // The grid is still there for those who like it.
  await page.getByRole('tab', { name: 'Storylines' }).click();
  await page.getByRole('button', { name: 'The Grid' }).click();
  await expect(page.getByRole('table')).toContainText('The harbor inquest');
  // From the storyline's own record in the Story Brain.
  await page.evaluate((id) => sessionStorage.setItem('ns-brain-sel', JSON.stringify({ kind: 'element', id })), A.id);
  await nav(page).getByRole('button', { name: 'Story Brain' }).click();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/storyline-record.png`, fullPage: true });
  await page.getByRole('button', { name: 'Open the Value Square' }).click();
  await expect(page.getByRole('dialog', { name: 'The Value Square' })).toContainText('In this storyline the value is Trust.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'The Value Square' })).toHaveCount(0);
});
