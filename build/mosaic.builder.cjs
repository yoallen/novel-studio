// The installer for Mosaic & Ink, the edition with no AI in it. Built from the same code as Story Canon,
// with STORY_EDITION=mosaic set for the window and the desktop shell.
// It installs beside Story Canon as its own program: its own name, Start menu entry, data folder
// (%APPDATA%\Mosaic & Ink) and port. The Claude SDK is left out of the installer entirely, and so is
// the I Declare War starter book, which was built from AI conversations.
const base = require('../package.json').build;

module.exports = {
  ...base,
  // The id is the one Writeous had (the program's name until 2026-12-02), so this installer replaces
  // an installed Writeous instead of sitting beside it.
  appId: 'org.yolandaallen.writeous',
  productName: 'Mosaic & Ink',
  // Windows install folders cannot take the ampersand here, so the program file and its folder are
  // spelled out. Everything she sees (Start menu, desktop, window, uninstall list) says Mosaic & Ink.
  executableName: 'Mosaic and Ink',
  extraMetadata: { name: 'mosaic-and-ink', productName: 'Mosaic & Ink' },
  files: [...base.files, '!node_modules/@anthropic-ai/**'],
  extraResources: [],
  win: { ...base.win, artifactName: 'Mosaic-and-Ink-Setup-${version}.${ext}' },
  nsis: { ...base.nsis, shortcutName: 'Mosaic & Ink' },
};
