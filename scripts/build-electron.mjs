// Bundles the desktop shell. STORY_EDITION=mosaic builds Mosaic & Ink; anything else builds Story Canon.
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const edition = process.env.STORY_EDITION === 'mosaic' ? 'mosaic' : 'canon';
let picked = 0;
await build({
  entryPoints: ['electron/main.ts'],
  bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external',
  outfile: 'dist-electron/main.mjs',
  plugins: [{
    // Every import of src/edition.ts gets the build's own edition file.
    name: 'pick-edition',
    setup(b) {
      const same = (p) => p.replace(/\\/g, '/').toLowerCase();
      b.onResolve({ filter: /(^|\/)edition(\.js)?$/ }, (args) => {
        const target = resolve(args.resolveDir, args.path.replace(/\.js$/, '') + '.ts');
        if (same(target) !== same(resolve('src/edition.ts'))) return undefined;
        picked++;
        return { path: resolve(`src/edition.${edition}.ts`) };
      });
    },
  }],
});
if (!picked) throw new Error(`The desktop shell was built without choosing its edition (${edition}).`);
copyFileSync('electron/preload.cjs', 'dist-electron/preload.cjs');
// The offline Dictionary and Thesaurus travels beside the bundle.
copyFileSync('src/core/data/wordnet.json.gz', 'dist-electron/wordnet.json.gz');
console.log(`Desktop shell built: ${edition}`);
