// Two programs from one codebase: Story Canon (the Sounding Board always on) and Mosaic & Ink (built in,
// switched off until the writer turns it on).
// Each test loads the code fresh for one edition, the way each installer is built.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const GUIDE = join(__dirname, '..', 'src', 'ui', 'guide');
const PORT = 47124;
const TOKEN = 'test-token-0123456789abcdef';

async function as(edition: 'canon' | 'mosaic') {
  vi.resetModules();
  process.env.STORY_EDITION = edition;
  return {
    edition: await import('../src/edition.js'),
    brand: (await import('../src/brand.js')).BRAND,
    text: await import('../src/editionText.js'),
    app: await import('../src/server/app.js'),
  };
}
afterEach(() => { delete process.env.STORY_EDITION; vi.resetModules(); });

const slug = (s: string) => s.replace(/<[^>]+>/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function guide(forEdition: (t: string) => string, skip: string[]) {
  return readdirSync(GUIDE).filter((f) => f.endsWith('.md') && !skip.includes(f)).sort().map((f) => [f, forEdition(readFileSync(join(GUIDE, f), 'utf8'))] as const);
}
function deadLinks(chapters: (readonly [string, string])[]) {
  const ids = new Set<string>();
  for (const [f, t] of chapters) {
    ids.add(f.replace(/^\d+-/, '').replace(/\.md$/, ''));
    for (const m of t.matchAll(/^#{1,4} (.+)$/gm)) ids.add(slug(m[1]!.replace(/[*_`]/g, '')));
  }
  const dead: string[] = [];
  for (const [f, t] of chapters) for (const m of t.matchAll(/\]\(#([^)]+)\)/g)) if (!ids.has(m[1]!)) dead.push(`${f} #${m[1]}`);
  return dead;
}

describe('the two editions', () => {
  it('Story Canon keeps its name, its line, and every word of its guide', async () => {
    const { brand, text } = await as('canon');
    expect(brand.name).toBe('Story Canon');
    expect(brand.motto).toBe('Story Canon remembers. You decide.');
    const chapters = guide(text.forEdition, []);
    expect(chapters.map(([, t]) => t).join('\n')).not.toMatch(/<!--(no)?ai/);
    expect(chapters.find(([f]) => f.startsWith('09-'))![1]).toContain('The Sounding Board');
    expect(deadLinks(chapters)).toEqual([]);
  });

  it('Mosaic & Ink, switched off: its own name and line, and only Settings mentions the Sounding Board', async () => {
    const { brand, text, edition } = await as('mosaic');
    expect(brand.name).toBe('Mosaic & Ink');
    expect(brand.motto).toBe('.\u00A0.\u00A0.\u00A0until the book is finished.');
    expect(edition.HAS_AI).toBe(false);
    const chapters = guide(text.forEdition, ['09-collaborator.md']);
    const all = chapters.map(([, t]) => t).join('\n');
    expect(all).not.toMatch(/Story Canon|<!--|nothing gets lost|remembers\. You decide|About you \(page/);
    for (const [f, t] of chapters) if (!f.startsWith('12-')) expect(t, f).not.toMatch(/collaborator|Sounding Board|Claude|ChatGPT|Anthropic|API key|Ask about this|\bAI\b(?! answers)/);
    const settings = chapters.find(([f]) => f.startsWith('12-'))![1];
    expect(settings).toContain('**Turn On the Sounding Board**');
    expect(settings).toContain('seven numbered pages');
    expect(all).toContain('Welcome to Mosaic & Ink');
    expect(deadLinks(chapters)).toEqual([]);
  });

  it('Mosaic & Ink, switched on: the whole guide, in its own name', async () => {
    const { text, edition } = await as('mosaic');
    edition.setSoundingBoard(true);
    const chapters = guide(text.forEdition, []);
    const all = chapters.map(([, t]) => t).join('\n');
    expect(all).not.toMatch(/Story Canon|<!--|nothing gets lost|remembers\. You decide/);
    expect(all).toContain('. . . until the book is finished.');
    expect(chapters.find(([f]) => f.startsWith('09-'))![1]).toContain('The Sounding Board');
    expect(all).toContain('**Turn Off the Sounding Board**');
    expect(all).toContain('eight numbered pages');
    expect(deadLinks(chapters)).toEqual([]);
  });

  it('With the Sounding Board off, the Settings pages after it move up one', async () => {
    const { text } = await as('mosaic');
    expect(text.forEdition('page **8 Other computers and backups**, then **6 All my novels**')).toBe('page **7 Other computers and backups**, then **5 All my novels**');
  });

  it('Mosaic & Ink answers as if the Sounding Board were absent until it is turned on, and remembers the switch', async () => {
    const { app: mod } = await as('mosaic');
    const dir = mkdtempSync(join(tmpdir(), 'ns-ed-'));
    const open = () => mod.buildApp({ dataPath: join(dir, 'db.sqlite3'), backupDir: join(dir, 'backups'), token: TOKEN, port: PORT });
    const headers = { host: `127.0.0.1:${PORT}`, 'x-studio-token': TOKEN, 'content-type': 'application/json' };
    let { app } = await open();
    try {
      expect(JSON.parse((await app.inject({ method: 'GET', url: '/api/sounding-board', headers })).body)).toEqual({ on: false, switchable: true });
      const p = JSON.parse((await app.inject({ method: 'POST', url: '/api/projects', headers, payload: JSON.stringify({ title: 'The Lantern House' }) })).body);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}/ai`, headers })).statusCode).toBe(404);
      expect((await app.inject({ method: 'PUT', url: '/api/ai/key', headers, payload: JSON.stringify({ key: 'x' }) })).statusCode).toBe(404);
      expect((await app.inject({ method: 'POST', url: `/api/projects/${p.id}/conversations/import-chat`, headers, payload: '{}' })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}`, headers })).statusCode).toBe(200);

      expect((await app.inject({ method: 'PUT', url: '/api/sounding-board', headers, payload: JSON.stringify({ on: true }) })).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}/ai`, headers })).statusCode).toBe(200);
      await app.close();
      ({ app } = await open());
      expect(JSON.parse((await app.inject({ method: 'GET', url: '/api/sounding-board', headers })).body).on).toBe(true);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}/ai`, headers })).statusCode).toBe(200);

      expect((await app.inject({ method: 'PUT', url: '/api/sounding-board', headers, payload: JSON.stringify({ on: false }) })).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}/ai`, headers })).statusCode).toBe(404);
    } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it('Story Canon has no switch: its Sounding Board is always there', async () => {
    const { app: mod } = await as('canon');
    const dir = mkdtempSync(join(tmpdir(), 'ns-ed-'));
    const { app } = await mod.buildApp({ dataPath: join(dir, 'db.sqlite3'), backupDir: join(dir, 'backups'), token: TOKEN, port: PORT });
    try {
      const headers = { host: `127.0.0.1:${PORT}`, 'x-studio-token': TOKEN, 'content-type': 'application/json' };
      expect(JSON.parse((await app.inject({ method: 'GET', url: '/api/sounding-board', headers })).body)).toEqual({ on: true, switchable: false });
      expect((await app.inject({ method: 'PUT', url: '/api/sounding-board', headers, payload: JSON.stringify({ on: false }) })).statusCode).toBe(400);
    } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("Mosaic & Ink speaks in the writer's own words, and handled work leaves I've got it", async () => {
    const { app: mod } = await as('mosaic');
    const labels = await import('../src/core/labels.js');
    const settings = await import('../src/core/settings.js');
    expect(labels.DEFAULT_STATUS_LABELS.developing).toBe('Thinking About It');
    expect(labels.DEFAULT_STATUS_LABELS.unanswered).toBe("I'm Not Sure");
    expect(labels.LOOSE_ENDS).toBe('Loose Ends');
    // A novel saved with Story Canon's starting words gets Mosaic & Ink's; words she changed stay.
    const old = settings.settingsOf({ settings: { ownedLabel: "{author}, it's on you now", reservedMarkers: ['Mine to write', 'Mine to build', 'Mine to design', 'Mine to choreograph', 'Mine to time', 'Mine to escalate', 'Mine to settle'] } });
    expect([old.ownedLabel, ...old.reservedMarkers]).toEqual(["I've got it", 'On hold', "It's handled"]);
    const own = settings.settingsOf({ settings: { ownedLabel: 'Mine, all mine', reservedMarkers: ['Mine to sing'] } });
    expect([own.ownedLabel, ...own.reservedMarkers]).toEqual(['Mine, all mine', 'Mine to sing']);

    const dir = mkdtempSync(join(tmpdir(), 'ns-ed-'));
    const { app } = await mod.buildApp({ dataPath: join(dir, 'db.sqlite3'), backupDir: join(dir, 'backups'), token: TOKEN, port: PORT });
    try {
      const headers = { host: `127.0.0.1:${PORT}`, 'x-studio-token': TOKEN, 'content-type': 'application/json' };
      const call = async (method: 'GET' | 'POST' | 'PATCH', url: string, body?: unknown) => JSON.parse((await app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) })).body);
      const p = await call('POST', '/api/projects', { title: 'The Lantern House' });
      const dee = await call('POST', `/api/projects/${p.id}/elements`, { kind: 'character', title: 'Dee' });
      const ettie = await call('POST', `/api/projects/${p.id}/elements`, { kind: 'character', title: 'Ettie' });
      await call('PATCH', `/api/elements/${dee.id}`, { reserved: "I've got it" });
      await call('PATCH', `/api/elements/${ettie.id}`, { reserved: "It's handled" });
      const list = await call('GET', `/api/projects/${p.id}/open-decisions`);
      const titles = (list.reserved ?? []).map((r: { title: string }) => r.title);
      expect(titles).toEqual(['Dee']);
    } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
  });
});
