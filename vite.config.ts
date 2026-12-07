// The window's build settings. The window is built to plain files that the local service serves, with nothing
// fetched from the internet, and STORY_EDITION=mosaic builds it as Mosaic & Ink.
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const version = (JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string }).version;

// The UI is built to static files and served by the local service (same origin, so the
// Host/Origin/token checks apply unchanged). No CDN: everything ships inside the app.
// STORY_EDITION=mosaic builds Mosaic & Ink. Every import of src/edition.ts is pointed at
// edition.canon.ts or edition.mosaic.ts, so the window knows which program it is.
const edition = process.env.STORY_EDITION === 'mosaic' ? 'mosaic' : 'canon';
// Paths are compared with forward slashes and in one case: on Windows, Vite writes C:/... and Node writes C:\...
const same = (p: string) => p.replace(/\\/g, '/').toLowerCase();
const editionFile = same(resolve(__dirname, 'src/edition.ts'));
let picked = 0;
const pickEdition: Plugin = {
  name: 'pick-edition',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!/(^|\/)edition(\.js|\.ts)?$/.test(source)) return null;
    const r = await this.resolve(source.replace(/\.js$/, '.ts'), importer, { ...options, skipSelf: true });
    if (!r || same(r.id) !== editionFile) return null;
    picked++;
    return resolve(__dirname, `src/edition.${edition}.ts`);
  },
  // A build that never chose its edition would quietly be the wrong program: stop it instead.
  buildEnd() { if (!picked) this.error(`The window was built without choosing its edition (${edition}).`); },
};

export default defineConfig({
  root: resolve(__dirname, 'src/ui'),
  base: './',
  plugins: [pickEdition, react()],
  define: { __APP_VERSION__: JSON.stringify(version), __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: { outDir: resolve(__dirname, 'dist/ui'), emptyOutDir: true, sourcemap: true, chunkSizeWarningLimit: 2000 },
});
