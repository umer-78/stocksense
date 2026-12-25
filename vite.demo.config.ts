/** Builds the live demo into docs/demo/ (served by GitHub Pages): `npm run build:demo`. */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

/** Modules that need Shopify or the database, and their stand-ins. */
const STAND_INS: Record<string, string> = {
  "app/lib/auth.ts": "auth.ts",
  "app/lib/context.server.ts": "context.ts",
  "app/lib/settings.server.ts": "settings.ts",
  "app/lib/planning.server.ts": "planning.ts",
  "app/lib/suppliers.server.ts": "suppliers.ts",
  "app/lib/purchase-orders.server.ts": "purchase-orders.ts",
  "app/lib/alerts.server.ts": "alerts.ts",
  "app/lib/api-keys.server.ts": "api-keys.ts",
  "app/lib/plan-cache.server.ts": "plan-cache.ts",
  "app/lib/setup.server.ts": "setup.ts",
  "app/lib/shopify/snapshot.server.ts": "snapshot.ts",
  "app/lib/shopify/client.ts": "client.ts",
  "app/db.server.ts": "db.ts",
};

function standIns(): Plugin {
  const swaps = new Map(Object.entries(STAND_INS).map(([from, to]) => [resolve(root, from), resolve(root, "demo/server", to)]));
  for (const file of [...swaps.keys(), ...swaps.values()]) {
    if (!existsSync(file)) throw new Error(`Demo stand-in: ${file} is missing`);
  }
  return {
    name: "forelark-demo-stand-ins",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const found = await this.resolve(source, importer, { ...options, skipSelf: true });
      return found ? (swaps.get(found.id) ?? null) : null;
    },
  };
}

export default defineConfig({
  root: resolve(root, "demo"),
  base: "./",
  publicDir: false,
  plugins: [standIns()],
  resolve: { alias: { "@shopify/app-bridge-react": resolve(root, "demo/app-bridge.tsx") } },
  esbuild: { jsx: "automatic" },
  define: {
    "process.env.SHOPIFY_APP_URL": JSON.stringify("https://your-forelark.example"),
    "process.env": "{}",
  },
  build: { outDir: resolve(root, "docs/demo"), emptyOutDir: true, chunkSizeWarningLimit: 700 },
});
