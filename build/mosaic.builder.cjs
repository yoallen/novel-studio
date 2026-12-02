// The installer for Mosaic & Ink. Built from the same code as Story Canon, with STORY_EDITION=mosaic
// set for the window and the desktop shell. The Sounding Board is in it, switched off until she turns it on.
// It installs beside Story Canon as its own program: its own name, Start menu entry, data folder
// (%APPDATA%\Mosaic & Ink) and port. The I Declare War starter book is left out; it is Yolanda's own.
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
  extraResources: [],
  win: { ...base.win, artifactName: 'Mosaic-and-Ink-Setup-${version}.${ext}' },
  nsis: { ...base.nsis, shortcutName: 'Mosaic & Ink' },
};
