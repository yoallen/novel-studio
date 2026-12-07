import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMap, newestGuide, START, END } from '../scripts/file-map.js';

// The Developer Guide's file map is built from each file's top comment. This fails when a file was added,
// moved or removed, or a top comment changed, without the map being written again, so the guide cannot fall behind.

describe('the Developer Guide file map', () => {
  it('lists every file the project keeps, each with what it is for', () => {
    const { md, files } = buildMap();
    expect(md).not.toMatch(/No description yet/);
    const guide = readFileSync(newestGuide(), 'utf8');
    const mapped = guide.slice(guide.indexOf(START) + START.length, guide.indexOf(END)).trim();
    expect(files.length).toBeGreaterThan(400);
    expect(mapped, 'The file map is out of date. Run: npx tsx scripts/file-map.ts').toBe(md.trim());
  });
});
