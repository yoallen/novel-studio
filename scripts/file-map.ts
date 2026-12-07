// Writes the Developer Guide's file and folder map: every file the project keeps, each with what it is for.
// A code file's description is the comment at its top, so the code and the guide always say the same thing;
// other files are described below. Run after adding, moving or removing a file:
//   npx tsx scripts/file-map.ts
// It rewrites the part of the newest guide in docs/developer-guide between the file-map markers.
// tests/file-map.test.ts fails when a file is missing from the map, so the map cannot fall behind.

import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const START = '<!-- file-map:start -->';
export const END = '<!-- file-map:end -->';

// What each folder holds. Folders the build makes, and are never saved in the project, are listed too.
const FOLDERS: [string, string][] = [
  ['.github/workflows', 'The instructions GitHub follows every time main changes: run the tests, then build and smoke-test both Windows installers.'],
  ['build', 'What the installer builder needs besides the code: the program icon and the Mosaic & Ink installer settings.'],
  ['docs', 'Everything written about the program that is not the program: this guide, the architecture, the requirements, the design system and the plans for later.'],
  ['docs/competitors', 'Screenshots and notes of a competing program, kept for comparison.'],
  ['docs/design', 'The design system, the earlier style guide and the mockups made before screens were built.'],
  ['docs/design/mockups', 'Mockups shown for approval before building, mostly the rounds of The Living Mosaic.'],
  ['docs/design/mockups/living-mosaic-motifs', 'Eight curved tile shapes drawn for a Living Mosaic round, with a page that previews them.'],
  ['docs/design/system', 'The Mosaic & Ink Design System, mirrored from the approved artifact: colors, sizes, spacing, controls and what never to do.'],
  ['docs/design/system/assets/Logos', 'The mosaic tile logos, for day and night.'],
  ['docs/design/system/components', 'One folder per control (button, field, tabs and the rest), each with how to use it and a preview page.'],
  ['docs/developer-guide', 'This Developer Guide. The newest file is the current one; its name carries its version, date and time.'],
  ['docs/requirements', 'The requirements register: every feature traced to your own words, with the sources it came from.'],
  ['docs/requirements/sources', 'The design conversation and story documents, read line by line and registered in sections.'],
  ['electron', 'The desktop shell: the part that makes the program a real Windows program with its own window.'],
  ['scripts', 'Small programs run by hand or by the build: making the desktop bundle, the dictionary, the starter book, the guide reference and this file map.'],
  ['scripts/wordnet-exc', 'WordNet\'s lists of irregular word forms (ran for run, mice for mouse), used to build the dictionary.'],
  ['seed', 'The starter book that ships inside Story Canon: I Declare War, built from your planning material.'],
  ['seed/idw/sources', 'Your planning documents for I Declare War, kept as the source of the starter book.'],
  ['src', 'The program itself. Everything the window shows and everything the service does.'],
  ['src/core', 'The heart: every rule about your books, with no screens in it. The service and the tests both use it.'],
  ['src/core/data', 'Ready-made data the core reads: the dictionary, beat sheets, the coach\'s notes.'],
  ['src/core/io', 'Bringing work in and sending it out: Word, RTF, PDF, EPUB, spreadsheets, chat exports and Book Design.'],
  ['src/server', 'The local service: the small private web server inside the program that the window talks to.'],
  ['src/ui', 'The window: every screen, the styles, and how the window talks to the service.'],
  ['src/ui/fieldteach', 'The teaching shown beside every field: what it is, why it matters, the common mistake and an example.'],
  ['src/ui/guide', 'The User\'s Guide, one chapter per file, shown inside the program under Help.'],
  ['tests', 'The unit tests: checks of the core and the service that run in seconds without a window.'],
  ['tests/e2e', 'The end-to-end tests: a real browser drives the real window against the real service, the way you would.'],
  ['tests/fixtures', 'Sample files the tests read, such as chat exports.'],
  ['node_modules (not saved in the project)', 'The outside libraries the program is built from, downloaded by npm install. Safe to delete; npm install brings them back.'],
  ['dist (not saved in the project)', 'The built window, made by vite build. Safe to delete; the build makes it again.'],
  ['dist-electron (not saved in the project)', 'The built desktop shell, made by npm run build:electron.'],
  ['release (not saved in the project)', 'Where a locally built installer lands. The installers you download come from GitHub instead.'],
  ['test-results (not saved in the project)', 'What a failed end-to-end test leaves behind: a screenshot and a snapshot of the page, for working out what went wrong.'],
];

// Files without a top comment of their own.
const FILES: Record<string, string> = {
  '.github/workflows/windows-installer.yml': 'The build on GitHub: on every push to main it runs the checks and unit tests, then builds, installs and starts both Windows installers (Story Canon and Mosaic & Ink), and keeps them for download.',
  '.gitignore': 'The list of things git never saves: libraries, builds, test leftovers and every library file, so your books never end up in the project.',
  'CLAUDE.md': 'Standing instructions for Claude when working on the program: your aesthetic rules, the two editions, how to test and ship.',
  'package.json': 'The program\'s name, its outside libraries, the commands (npm run ...), and the Story Canon installer settings.',
  'package-lock.json': 'The exact version of every outside library, so every build uses the same ones. Written by npm; never edited by hand.',
  'tsconfig.json': 'TypeScript\'s settings: how strictly the code is checked.',
  'build/icon.png': 'The program icon, used for the window, the installer and the Start menu.',
  'docs/ARCHITECTURE.md': 'The original architecture: the four promises, the stack, the security model and the data model, as agreed in October 2026.',
  'docs/FUTURE.md': 'Plans, decisions and what was built when, with your words; the long memory of the project.',
  'docs/competitors/README.md': 'What the competitor says and claims, one entry per sighting.',
  'docs/design/style-guide.html': 'The earlier style guide draft, before the design system was approved.',
  'docs/design/system/README.md': 'The design system\'s rules in words: the brand, the jewels, type, spacing, lift, and the Never list.',
  'docs/design/system/tokens.json': 'The design system\'s colors, sizes and spacing as data.',
  'docs/design/system/design-system.json': 'The design system\'s description as data, as exported from the artifact.',
  'docs/design/system/assets/Logos/README.md': 'Which logo to use where.',
  'docs/design/mockups/living-mosaic-motifs/README.txt': 'What the motif shapes are and how they were drawn.',
  'docs/design/mockups/living-mosaic-motifs/motif-paths.json': 'The eight motif shapes as path data.',
  'docs/design/mockups/living-mosaic-motifs/engine.html': 'A page that previews the motif shapes fitted as tiles.',
  'docs/design/mockups/living-mosaic-motifs/motif-sheet.svg': 'All eight motif shapes on one sheet.',
  'docs/design/mockups/scene-card.html': 'The scene card mockup.',
  'docs/requirements/README.md': 'How the requirements register was made and how to read it.',
  'docs/requirements/00-decisions-with-claude.md': 'Decisions you made while the program was built (D-1, D-2 and on), in your words.',
  'docs/requirements/A-principles-brain-characters-ai.md': 'Requirements, part A: the principles, the Story Brain, characters and the AI collaborator.',
  'docs/requirements/B-writing-ux-platform-io-scope.md': 'Requirements, part B: writing, the window, the platform, import and export.',
  'docs/requirements/C-architecture-zoom-ripple.md': 'Requirements, part C: story architecture, Narrative Zoom and the Ripple Effect.',
  'docs/requirements/IDW-story-data.md': 'The I Declare War story data register the starter book is built from.',
  'docs/requirements/verification.md': 'How each requirement was checked.',
  'seed/I Declare War.storycanon.json': 'The I Declare War starter book, ready to open. Shipped with Story Canon only.',
  'src/core/data/WORDNET-LICENSE.txt': 'WordNet\'s license, which allows its use with credit.',
  'src/core/data/beat-depth.json': 'How much room each beat takes and how deep it goes, after Jessica Brody, in our own words.',
  'src/core/data/brody-beats.json': 'Jessica Brody\'s Save the Cat Writes a Novel beats, in our own words.',
  'src/core/data/coach-notes.json': 'The push coach\'s daily notes: lines about writers, writing and fun, none repeated in a hundred days.',
  'src/core/data/coach-spotlights.json': 'The push coach\'s spotlights on writers.',
  'src/core/data/save-the-cat-yolanda.json': 'Your own Save the Cat beat sheet, as you use it.',
  'src/core/data/wordnet.json.gz': 'The offline dictionary and thesaurus, packed small. Built by scripts/build-wordnet.mjs.',
  'src/ui/index.html': 'The one web page the window loads; every screen is drawn inside it.',
  'src/ui/env.d.ts': 'Tells TypeScript about the build tool\'s extras. Nothing to change here.',
  'src/ui/fieldteach/people.json': 'Teaching for the fields on characters and people.',
  'src/ui/fieldteach/structure.json': 'Teaching for the fields on beats, scenes and structure.',
  'src/ui/fieldteach/world.json': 'Teaching for the fields on places, the story world and worldbuilding.',
  'src/ui/fieldteach/extra.json': 'Teaching for every other field.',
  'tests/fixtures/chatgpt-export.json': 'A small sample ChatGPT export, for the import tests.',
  'tests/fixtures/claude-export.json': 'A small sample Claude export, for the import tests.',
  'tests/e2e/helpers.ts': 'Shared steps for the end-to-end tests: the test token and opening a fresh book.',
  'tests/helpers.ts': 'Shared steps for the unit tests: a fresh, throwaway library.',
};

// A guide chapter's title is its first heading.
function guideTitle(f: string, text: string) {
  const h = /^#\s+(.+)$/m.exec(text);
  return h ? `User's Guide chapter: ${h[1]!.replace(/<!--.*?-->/g, '').trim()}.` : 'A User\'s Guide chapter.';
}

// The opening comment of a code file, cleaned of requirement codes, cut to about two sentences.
function topComment(text: string): string {
  // The imports (some run over several lines) come out first; the comment is what follows them.
  const lines = text.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '').replace(/^import\s+['"][^'"]+['"];?[ \t]*$/gm, '').split('\n');
  const out: string[] = [];
  let inBlock = false;
  for (const raw of lines.slice(0, 80)) {
    const t = raw.trim();
    if (!out.length && !inBlock && (t === '' || t.startsWith('<'))) continue;
    // Inside a /* ... */ block every line is comment, whatever it starts with.
    if (inBlock) { const c = t.replace(/^\*\s?/, '').replace(/\*\/$/, '').trim(); if (c) out.push(c); if (t.includes('*/')) break; continue; }
    if (t.startsWith('/*') && !t.includes('*/')) { inBlock = true; const c = t.replace(/^\/\*\*?\s*/, '').trim(); if (c) out.push(c); continue; }
    if (/^(\/\/|\/\*|\*)/.test(t)) { const c = t.replace(/^(\/\/+|\/\*\*?|\*\/?)\s*/, '').replace(/\*\/$/, '').trim(); if (c) out.push(c); else if (out.length) break; }
    else break;
  }
  const s = out.join(' ').replace(/\s*\((?:R-[A-C]-\d+[^)]*|S\d[^)]*|AC\d+[^)]*|D-\d+[^)]*)\)/g, '').replace(/\s+/g, ' ').trim();
  // Two sentences or so; a.m. and p.m. and e.g. are not the end of one.
  const safe = s.replace(/\b(a|p)\.m\./g, '$1\u2024m\u2024').replace(/\be\.g\./g, 'e\u2024g\u2024').replace(/(\d)\.(?=\d)/g, '$1\u2024');
  // A sentence ends at . ! or ? followed by a space and a capital (or a quote or bracket opening the next).
  const sentences = safe.split(/(?<=[.!?]["')]?)\s+(?=["'(A-Z])/);
  let r = '';
  for (const x of sentences) { if (r.length >= 140 && (r + ' ' + x).length > 320) break; r = r ? `${r} ${x}` : x; }
  return r.trim().replace(/\u2024/g, '.');
}

function testLine(text: string) {
  const m = /(?:describe|test|it)\(\s*(['"`])(.+?)\1/.exec(text);
  return m ? `Tests: ${m[2]!.replace(/\\'/g, "'")}.` : 'Tests.';
}

export function describe(f: string, text: string): string {
  if (FILES[f]) return FILES[f]!;
  if (f.startsWith('src/ui/guide/')) return guideTitle(f, text);
  if (/^docs\/competitors\/.+\.jpg$/.test(f)) return 'A screenshot of the competitor, kept for comparison.';
  if (/^docs\/design\/mockups\/living-mosaic.*\.html$/.test(f)) return 'One round of The Living Mosaic mockups, shown for approval.';
  if (/^docs\/design\/mockups\/living-mosaic-motifs\/.+\.svg$/.test(f)) return 'One motif shape.';
  if (/^docs\/design\/system\/components\/.+\/README\.md$/.test(f)) return 'How to use this control, and how not to.';
  if (/^docs\/design\/system\/components\/.+\/preview\.html$/.test(f)) return 'A preview page of this control.';
  if (/^docs\/design\/system\/assets\/Logos\/.+\.svg$/.test(f)) return f.includes('night') ? 'The mosaic tiles logo, for dark grounds.' : 'The mosaic tiles logo.';
  if (/^docs\/requirements\/sources\/section-\d\.md$/.test(f)) return 'One section of the design conversation, read line by line and registered.';
  if (/^docs\/requirements\/sources\/section-docs-/.test(f)) return f.includes('spec') ? 'ChatGPT\'s specification and briefs, registered as its restatements, not your words.' : 'Your story documents, registered with their own labels.';
  if (/^seed\/idw\/sources\//.test(f)) return 'One of your I Declare War planning documents, the source of the starter book.';
  if (/^scripts\/wordnet-exc\//.test(f)) return 'Irregular word forms for one part of speech.';
  if (/^docs\/developer-guide\//.test(f)) return 'This Developer Guide (the newest file is current).';
  if (/^tests\/.+\.(test|spec)\.ts$/.test(f)) return testLine(text);
  if (/\.(ts|tsx|mts|mjs|cjs|css)$/.test(f)) return topComment(text) || 'No description yet: add a comment at the top of the file.';
  return 'No description yet: add one to scripts/file-map.ts.';
}

export function buildMap(root = '.'): { md: string; files: string[] } {
  const files = execSync('git ls-files', { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
    .filter((f) => !f.startsWith('docs/developer-guide/'));
  const byFolder = new Map<string, string[]>();
  for (const f of files) { const d = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '(the top folder)'; byFolder.set(d, [...(byFolder.get(d) ?? []), f]); }
  const out: string[] = [];
  out.push('### The Folders', '');
  out.push('| Folder | What it holds |', '| --- | --- |');
  for (const [f, d] of FOLDERS) out.push(`| \`${f}\` | ${d} |`);
  out.push('');
  out.push('### Every File, Folder by Folder', '');
  const order = [...byFolder.keys()].sort((a, b) => (a === '(the top folder)' ? -1 : b === '(the top folder)' ? 1 : a.localeCompare(b)));
  for (const d of order) {
    out.push(`#### ${d === '(the top folder)' ? 'The Top Folder' : `\`${d}/\``}`, '');
    out.push('| File | What it is for |', '| --- | --- |');
    for (const f of byFolder.get(d)!.sort()) {
      let text = '';
      try { if (!/\.(jpg|png|gz|docx|exc)$/.test(f)) text = readFileSync(join(root, f), 'utf8'); } catch { /* described by name */ }
      out.push(`| \`${f.slice(f.lastIndexOf('/') + 1)}\` | ${describe(f, text).replace(/\|/g, '\\|')} |`);
    }
    out.push('');
  }
  return { md: out.join('\n'), files };
}

export function newestGuide(root = '.') {
  const dir = join(root, 'docs', 'developer-guide');
  // Newest by the date and time in the name (the version number alone would sort 1.10 before 1.2).
  const stamp = (f: string) => /(\d{4}-\d{2}-\d{2}-\d{4})\.md$/.exec(f)?.[1] ?? '';
  const g = readdirSync(dir).filter((f) => /^Story-Canon-Developer-Guide-v.+\.md$/.test(f)).sort((a, b) => stamp(a).localeCompare(stamp(b))).pop();
  if (!g) throw new Error('No Developer Guide found in docs/developer-guide.');
  return join(dir, g);
}

if (process.argv[1] && process.argv[1].endsWith('file-map.ts')) {
  const file = newestGuide();
  const text = readFileSync(file, 'utf8');
  const a = text.indexOf(START), b = text.indexOf(END);
  if (a < 0 || b < a) throw new Error(`The guide has no ${START} ... ${END} markers.`);
  const { md, files } = buildMap();
  writeFileSync(file, `${text.slice(0, a + START.length)}\n${md}\n${text.slice(b)}`);
  console.log(`File map written into ${file}: ${files.length} files.`);
}
