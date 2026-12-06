// The desktop shell. It starts the local service inside the app, on 127.0.0.1 with a fresh token,
// and opens one window onto it. Her library lives in her user folder; her API key lives in the
// operating system's secure storage (Windows Data Protection), never in a plain file.

import { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, shell } from 'electron';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, join } from 'node:path';
import { buildApp } from '../src/server/app.js';
import { BRAND } from '../src/brand.js';
import { EDITION_ID } from '../src/edition.js';
import { researchRoom } from './research.js';

app.setName(BRAND.name);
// Each edition keeps its library in its own folder: %APPDATA%\Story Canon or %APPDATA%\Mosaic & Ink.
app.setPath('userData', join(app.getPath('appData'), BRAND.name));
if (!app.requestSingleInstanceLock()) app.quit();
// Mosaic & Ink was called Writeous until 2026-12-02. A library, its backups and its exports made under
// the old name move to the new one the first time it opens, so nothing is left behind.
if (EDITION_ID === 'mosaic') {
  for (const base of [app.getPath('appData'), app.getPath('documents')]) {
    const old = join(base, 'Writeous'), now = join(base, BRAND.name);
    try { if (existsSync(old) && !existsSync(now)) renameSync(old, now); } catch { /* the old folder stays; nothing is lost */ }
  }
}

const here = app.getAppPath();
const userData = app.getPath('userData');
const keyFile = join(userData, 'claude-key.bin');
const voiceFile = join(userData, 'voice-keys.bin');
const logFile = join(userData, EDITION_ID === 'mosaic' ? 'mosaic-and-ink.log' : 'story-canon.log');
const log = (m: string) => { try { appendFileSync(logFile, `${new Date().toISOString()} ${m}\n`); } catch { /* nowhere to write */ } };

// Tests on Linux machines with no keyring can opt in to plain-text storage; Windows always uses Data Protection.
if (process.platform === 'linux' && process.env.STORY_CANON_TEST_PLAIN_KEYS === '1') (safeStorage as unknown as { setUsePlainTextEncryption?: (v: boolean) => void }).setUsePlainTextEncryption?.(true);

function readKey(): string | null {
  try {
    if (!existsSync(keyFile) || !safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(readFileSync(keyFile));
  } catch (e) { log(`key: ${(e as Error).message}`); return null; }
}
/** Keeps the key in the operating system's secure storage. Returns false when it could not be kept. */
function writeKey(key: string | null): boolean {
  try {
    if (!key) { rmSync(keyFile, { force: true }); return true; }
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this computer.');
    writeFileSync(keyFile, safeStorage.encryptString(key));
    return true;
  } catch (e) { log(`key: ${(e as Error).message}`); return false; }
}

/** Online voice keys (Microsoft Azure, ElevenLabs), kept the same way as the Sounding Board's key. */
function readVoiceKeys() {
  try {
    if (!existsSync(voiceFile) || !safeStorage.isEncryptionAvailable()) return null;
    return JSON.parse(safeStorage.decryptString(readFileSync(voiceFile)));
  } catch (e) { log(`voices: ${(e as Error).message}`); return null; }
}
function writeVoiceKeys(keys: { azure?: unknown; elevenlabs?: unknown }): boolean {
  try {
    if (!keys.azure && !keys.elevenlabs) { rmSync(voiceFile, { force: true }); return true; }
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this computer.');
    writeFileSync(voiceFile, safeStorage.encryptString(JSON.stringify(keys)));
    return true;
  } catch (e) { log(`voices: ${(e as Error).message}`); return false; }
}

function tryPort(port: number): Promise<number | null> {
  return new Promise((resolve) => {
    const s = createServer();
    s.once('error', () => resolve(null));
    s.listen(port, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)); });
  });
}
/** The same port every time, so the window's own memory (last open novel, view choices) carries over between launches. */
async function steadyPort(): Promise<number> {
  const file = join(userData, 'port.txt');
  const saved = existsSync(file) ? Number(readFileSync(file, 'utf8')) : 0;
  // Each edition has its own home port, so Story Canon and Mosaic & Ink can both be open at once.
  const home = EDITION_ID === 'mosaic' ? 47331 : 47321;
  for (const p of [saved, home].filter((x) => x > 1024)) { const ok = await tryPort(p); if (ok) { writeFileSync(file, String(ok)); return ok; } }
  const any = (await tryPort(0))!;
  writeFileSync(file, String(any));
  return any;
}

let win: BrowserWindow | null = null;
let closeListening = false, letClose = false;
ipcMain.on('close-listening', () => { closeListening = true; });
ipcMain.on('close-now', () => { letClose = true; win?.close(); });
let service: Awaited<ReturnType<typeof buildApp>>['app'] | null = null;

async function start() {
  mkdirSync(userData, { recursive: true });
  const port = await steadyPort();
  const token = randomBytes(24).toString('hex');
  const resources = app.isPackaged ? process.resourcesPath : here;
  const built = await buildApp({
    dataPath: join(userData, 'library.sqlite3'),
    backupDir: join(app.getPath('documents'), BRAND.name, 'Backups'),
    token, port,
    staticDir: join(here, 'dist', 'ui'),
    seedDir: join(resources, 'seed'),
    aiKey: readKey(),
    onKeyChange: writeKey,
    voiceKeys: readVoiceKeys(),
    onVoiceKeysChange: writeVoiceKeys,
    desktop: true,
  });
  service = built.app;
  await service.listen({ host: '127.0.0.1', port });
  log(`started on ${port}`);

  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1000, minHeight: 640, show: false,
    title: BRAND.name, backgroundColor: '#522875', autoHideMenuBar: true,
    icon: join(here, 'build', 'icon.png'),
    webPreferences: { preload: join(here, 'dist-electron', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  const origin = `http://127.0.0.1:${port}`;
  // The Research Room: a walled-off browser inside the window, forgotten when the room closes.
  researchRoom(() => win, () => origin);
  // Only her own pages load in this window. Links to the web open in her browser.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(origin)) { e.preventDefault(); if (/^https?:/.test(url)) void shell.openExternal(url); } });
  win.once('ready-to-show', () => win?.show());
  // How Did Today Feel?: when the window is listening, closing asks it first. It answers by closing,
  // and if it does not answer within a minute and a half, the window closes anyway.
  win.on('close', (e) => {
    if (letClose || !closeListening || !win) return;
    e.preventDefault();
    win.webContents.send('close-asked');
    setTimeout(() => { letClose = true; win?.close(); }, 90_000);
  });
  await win.loadURL(`${origin}/#t=${token}`);
}

ipcMain.handle('choose-folder', async (_e, title?: string) => {
  const r = await dialog.showOpenDialog(win!, { title: typeof title === 'string' && title ? title : 'Where should backups go?', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0] ?? null;
});

// Exports: she chooses where the file goes (starting in Documents\Story Canon\Exports), and the window is told
// exactly where it went, so it can say so and open that folder for her.
ipcMain.handle('save-file', async (_e, name: unknown, data: unknown) => {
  if (typeof name !== 'string' || typeof data !== 'string') return null;
  const safe = basename(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 180) || 'Export';
  const dir = join(app.getPath('documents'), BRAND.name, 'Exports');
  try { mkdirSync(dir, { recursive: true }); } catch { /* the dialog still opens */ }
  const r = await dialog.showSaveDialog(win!, { title: 'Save the exported file', defaultPath: join(dir, safe) });
  if (r.canceled || !r.filePath) return null;
  writeFileSync(r.filePath, Buffer.from(data, 'base64'));
  return r.filePath;
});
// Spelling: words she adds to her dictionary, or this book's words while the book is open.
const words = (x: unknown) => (Array.isArray(x) ? x.filter((w): w is string => typeof w === 'string' && w.length > 0 && w.length <= 80).slice(0, 5000) : []);
ipcMain.handle('spell-learn', (_e, list: unknown) => { const s = win?.webContents.session; if (s) for (const w of words(list)) s.addWordToSpellCheckerDictionary(w); });
ipcMain.handle('spell-forget', (_e, list: unknown) => { const s = win?.webContents.session; if (s) for (const w of words(list)) s.removeWordFromSpellCheckerDictionary(w); });
ipcMain.handle('show-file', (_e, path: unknown) => { if (typeof path === 'string' && existsSync(path)) shell.showItemInFolder(path); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: 'File', submenu: [{ role: 'quit', label: `Close ${BRAND.name}` }] },
  { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
  { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
]));

// Closing waits for the last verified backup and a clean shutdown of her library.
let closing = false;
app.on('before-quit', (e) => {
  if (closing || !service) return;
  e.preventDefault(); closing = true;
  void service.close().catch((err) => log(`close: ${(err as Error).message}`)).finally(() => app.exit(0));
});
app.on('window-all-closed', () => app.quit());

app.whenReady().then(start).catch((e) => {
  log(`start failed: ${(e as Error).stack ?? e}`);
  dialog.showErrorBox(BRAND.name, `${BRAND.name} could not start. Your work is safe. Details were written to ${logFile}.`);
  app.exit(1);
});
