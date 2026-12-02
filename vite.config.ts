import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const version = (JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string }).version;

// The UI is built to static files and served by the local service (same origin, so the
// Host/Origin/token checks apply unchanged). No CDN: everything ships inside the app.
// STORY_EDITION=writeous builds Writeous, the edition with no AI in it. Every import of src/edition.ts
// is pointed at edition.canon.ts or edition.writeous.ts, whose plain true and false let the bundler
// drop the other edition's code from the build entirely.
const edition = process.env.STORY_EDITION === 'writeous' ? 'writeous' : 'canon';
const editionFile = resolve(__dirname, 'src/edition.ts');
const pickEdition: Plugin = {
  name: 'pick-edition',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!/(^|\/)edition(\.js|\.ts)?$/.test(source)) return null;
    const r = await this.resolve(source.replace(/\.js$/, '.ts'), importer, { ...options, skipSelf: true });
    return r && r.id === editionFile ? resolve(__dirname, `src/edition.${edition}.ts`) : null;
  },
};

// Writeous carries no AI code and no AI words. The screens that exist only for the collaborator
// become empty, and the guide and the field teaching are read for Writeous before they are bundled,
// so the Story Canon-only passages are not in the build at all (src/editionText.ts says how).
const AI_ONLY_SCREENS = ['ConversationsView.tsx', 'AboutYou.tsx'];
const writeousOnly: Plugin = {
  name: 'writeous-only',
  enforce: 'pre',
  async load(id) {
    if (edition !== 'writeous') return null;
    const file = id.split('?')[0]!;
    const name = file.split(/[\\/]/).pop()!;
    if (AI_ONLY_SCREENS.includes(name) && /src[\\/]ui[\\/]/.test(file)) {
      const exported = name === 'AboutYou.tsx' ? 'AboutYou' : 'ConversationsView';
      return `export function ${exported}() { return null; }`;
    }
    const isGuide = /src[\\/]ui[\\/]guide[\\/][^\\/]+\.md$/.test(file) && id.includes('?raw');
    const isTeach = /src[\\/]ui[\\/]fieldteach[\\/][^\\/]+\.json$/.test(file);
    if (!isGuide && !isTeach) return null;
    const { forEdition } = await import('./src/editionText');
    const text = name === '09-collaborator.md' ? '' : forEdition(readFileSync(file, 'utf8'));
    return isGuide ? `export default ${JSON.stringify(text)};` : text;
  },
};

export default defineConfig({
  root: resolve(__dirname, 'src/ui'),
  base: './',
  plugins: [pickEdition, writeousOnly, react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { outDir: resolve(__dirname, 'dist/ui'), emptyOutDir: true, sourcemap: true, chunkSizeWarningLimit: 2000 },
});
