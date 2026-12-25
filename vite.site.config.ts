/** Bundles the home page's 3D shelf into docs/shelf.js: `npm run build:site`. */
import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = import.meta.dirname;

export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(root, "docs"),
    // docs/ holds the hand-written pages; only shelf.js is replaced.
    emptyOutDir: false,
    chunkSizeWarningLimit: 700,
    modulePreload: false,
    rollupOptions: { input: resolve(root, "site/shelf.ts"), output: { entryFileNames: "shelf.js" } },
  },
});
