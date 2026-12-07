import { describe, it, expect, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { Store } from '../src/core/store.js';
import { MIGRATIONS } from '../src/core/schema.js';
import { copyBeforeUpgrade } from '../src/core/backup.js';

// The safety net for going back to an older version: before an update changes the library's shape,
// a copy of the library exactly as the older version left it is kept beside the backups.

let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });
const latest = MIGRATIONS[MIGRATIONS.length - 1]!.version;

describe('a copy before an upgrade', () => {
  it('is made only when an update will change the library, and opens at the older shape', () => {
    dir = mkdtempSync(join(tmpdir(), 'ns-upgrade-'));
    const lib = join(dir, 'library.sqlite3'), backups = join(dir, 'Backups');
    expect(copyBeforeUpgrade(lib, backups)).toBeNull(); // no library yet
    new Store(lib).close();
    expect(copyBeforeUpgrade(lib, backups)).toBeNull(); // already current: nothing to do
    // Pretend an older program left the library one step behind.
    const db = new Database(lib); db.prepare("UPDATE meta SET value=? WHERE key='schema_version'").run(String(latest - 1)); db.close();
    const file = copyBeforeUpgrade(lib, backups)!;
    expect(existsSync(file)).toBe(true);
    expect(file).toMatch(new RegExp(`schema${latest - 1}-before-upgrade\\.sqlite3$`));
    const copy = new Database(file, { readonly: true });
    expect((copy.prepare("SELECT value FROM meta WHERE key='schema_version'").get() as { value: string }).value).toBe(String(latest - 1));
    copy.close();
    // Only the five most recent are kept.
    for (let i = 0; i < 6; i++) copyBeforeUpgrade(lib, backups);
    expect(readdirSync(backups).filter((f) => f.endsWith('-before-upgrade.sqlite3'))).toHaveLength(5);
  });
});
