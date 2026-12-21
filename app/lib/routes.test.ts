import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import routes from "../routes";

type Entry = { file: string; path?: string; index?: boolean; children?: Entry[] };

const appDir = join(__dirname, "..");

function listedFiles(entries: Entry[]): string[] {
  return entries.flatMap((entry) => [entry.file, ...listedFiles(entry.children ?? [])]);
}

/** Route modules on disk: top-level files in app/routes, or route.tsx in a folder. */
function routeFilesOnDisk(): string[] {
  const dir = join(appDir, "routes");
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith(".")) return [];
    if (statSync(join(dir, name)).isDirectory()) return [`routes/${name}/route.tsx`];
    return /\.(tsx?|jsx?)$/.test(name) ? [`routes/${name}`] : [];
  });
}

describe("routes.ts", () => {
  const listed = listedFiles(routes as Entry[]);

  it("lists every route file exactly once", () => {
    expect([...listed].sort()).toEqual(routeFilesOnDisk().sort());
  });

  it("keeps the webhook paths registered in shopify.app.toml", () => {
    const paths = (routes as Entry[]).map((entry) => entry.path).filter(Boolean);
    for (const path of [
      "webhooks/app/uninstalled",
      "webhooks/app/scopes_update",
      "webhooks/inventory_levels/update",
      "webhooks/customers/data_request",
      "webhooks/customers/redact",
      "webhooks/shop/redact",
    ]) {
      expect(paths).toContain(path);
    }
  });
});
