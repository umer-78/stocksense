/** Bundles the home page's 3D shelf into docs/shelf.js: `npm run build:site`. */
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

/**
 * three.js names its objects with ids made from Math.random(). Nothing here
 * depends on them being unguessable, but they are ids all the same, so the
 * bundle draws them from the browser's secure generator.
 */
const secureIds = (): Plugin => ({
  name: "three-secure-ids",
  transform(code, id) {
    if (!/three\.core\.js$/.test(id)) return null;
    const out = code.replace(
      /const (d[0-3]) = Math\.random\(\) \* 0xffffffff \| 0;/g,
      "const $1 = crypto.getRandomValues( new Uint32Array( 1 ) )[ 0 ] | 0;",
    );
    if (out === code) this.error("three.js changed how it makes ids: update the three-secure-ids plugin.");
    return { code: out, map: null };
  },
});

export default defineConfig({
  publicDir: false,
  plugins: [secureIds()],
  build: {
    outDir: resolve(root, "docs"),
    // docs/ holds the hand-written pages; only shelf.js is replaced.
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
    modulePreload: false,
    rollupOptions: { input: resolve(root, "site/shelf.ts"), output: { entryFileNames: "shelf.js" } },
  },
});
