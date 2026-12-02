// Bundles the desktop shell. STORY_EDITION=writeous builds Writeous; anything else builds Story Canon.
// The edition is fixed into the bundle, so code for the other edition is dropped.
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const edition = process.env.STORY_EDITION === 'writeous' ? 'writeous' : 'canon';
await build({
  entryPoints: ['electron/main.ts'],
  bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external',
  outfile: 'dist-electron/main.mjs',
  // Folds the edition's plain true and false, so the other edition's code is left out.
  minifySyntax: true,
  define: { __HAS_AI__: edition === 'canon' ? 'true' : 'false' },
  plugins: [{
    // Every import of src/edition.ts gets the build's own edition file, with plain true and false.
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
