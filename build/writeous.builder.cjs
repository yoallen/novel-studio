// The installer for Writeous, the edition with no AI in it. Built from the same code as Story Canon,
// with STORY_EDITION=writeous set for the window and the desktop shell.
// It installs beside Story Canon as its own program: its own name, Start menu entry, data folder
// (%APPDATA%\Writeous) and port. The Claude SDK is left out of the installer entirely, and so is
// the I Declare War starter book, which was built from AI conversations.
const base = require('../package.json').build;

module.exports = {
  ...base,
  appId: 'org.yolandaallen.writeous',
  productName: 'Writeous',
  extraMetadata: { name: 'writeous', productName: 'Writeous' },
  files: [...base.files, '!node_modules/@anthropic-ai/**'],
  extraResources: [],
  win: { ...base.win, artifactName: 'Writeous-Setup-${version}.${ext}' },
  nsis: { ...base.nsis, shortcutName: 'Writeous' },
};
