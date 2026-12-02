// Bundles the desktop shell. STORY_EDITION=mosaic builds Mosaic & Ink; anything else builds Story Canon.
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const edition = process.env.STORY_EDITION === 'mosaic' ? 'mosaic' : 'canon';
await build({
  entryPoints: ['electron/main.ts'],
  bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external',
  outfile: 'dist-electron/main.mjs',
  plugins: [{
    // Every import of src/edition.ts gets the build's own edition file.
    name: 'pick-edition',
    setup(b) {
      b.onResolve({ filter: /(^|\/)edition(\.js)?$/ }, (args) => {
        const target = resolve(args.resolveDir, args.path.replace(/\.js$/, '') + '.ts');
        return target === resolve('src/edition.ts') ? { path: resolve(`src/edition.${edition}.ts`) } : undefined;
      });
    },
  }],
});
copyFileSync('electron/preload.cjs', 'dist-electron/preload.cjs');
console.log(`Desktop shell built: ${edition}`);
