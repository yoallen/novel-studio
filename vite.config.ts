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

export default defineConfig({
  root: resolve(__dirname, 'src/ui'),
  base: './',
  plugins: [pickEdition, react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { outDir: resolve(__dirname, 'dist/ui'), emptyOutDir: true, sourcemap: true, chunkSizeWarningLimit: 2000 },
});
