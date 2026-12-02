// Two programs from one codebase: Story Canon (with the collaborator) and Mosaic & Ink (no AI at all).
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
    brand: (await import('../src/brand.js')).BRAND,
    text: await import('../src/editionText.js'),
    app: await import('../src/server/app.js'),
  };
}
afterEach(() => { delete process.env.STORY_EDITION; vi.resetModules(); });

const slug = (s: string) => s.replace(/<[^>]+>/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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

  it('Mosaic & Ink has its own name and line, and its guide never mentions an AI', async () => {
    const { brand, text } = await as('mosaic');
    expect(brand.name).toBe('Mosaic & Ink');
    expect(brand.motto).toBe('. . . until the book is finished.');
    const chapters = guide(text.forEdition, ['09-collaborator.md']);
    const all = chapters.map(([, t]) => t).join('\n');
    expect(all).not.toMatch(/collaborator|Sounding Board|Claude|ChatGPT|Anthropic|API key|Ask about this|\bAI\b|Story Canon|<!--|nothing gets lost|remembers\. You decide/);
    expect(all).toContain('Welcome to Mosaic & Ink');
    expect(deadLinks(chapters)).toEqual([]);
  });

  it('Mosaic & Ink renumbers the Settings pages the guide names', async () => {
    const { text } = await as('mosaic');
    expect(text.forEdition('page **8 Other computers and backups**, then **6 All my novels**')).toBe('page **6 Other computers and backups**, then **4 All my novels**');
  });

  it('Mosaic & Ink serves no collaborator and takes in no chats', async () => {
    const { app: mod } = await as('mosaic');
    const dir = mkdtempSync(join(tmpdir(), 'ns-ed-'));
    const { app } = await mod.buildApp({ dataPath: join(dir, 'db.sqlite3'), backupDir: join(dir, 'backups'), token: TOKEN, port: PORT });
    try {
      const headers = { host: `127.0.0.1:${PORT}`, 'x-studio-token': TOKEN, 'content-type': 'application/json' };
      const p = JSON.parse((await app.inject({ method: 'POST', url: '/api/projects', headers, payload: JSON.stringify({ title: 'The Death of Sabrina Sawyer' }) })).body);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}/ai`, headers })).statusCode).toBe(404);
      expect((await app.inject({ method: 'PUT', url: '/api/ai/key', headers, payload: JSON.stringify({ key: 'x' }) })).statusCode).toBe(404);
      expect((await app.inject({ method: 'POST', url: `/api/projects/${p.id}/conversations/import-chat`, headers, payload: '{}' })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${p.id}`, headers })).statusCode).toBe(200);
    } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
  });
});
