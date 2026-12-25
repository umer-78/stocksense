import { beforeEach, describe, expect, it } from "vitest";

import { cachedRows, clearForecastCache, type ForecastRequest } from "./forecast-cache.server";
import { EMPTY_PLANNING } from "./planning";
import { DEFAULT_SETTINGS } from "./settings";
import type { StoredSnapshot } from "./shopify/types";

const snapshot: StoredSnapshot = {
  version: 4,
  fetchedAt: "2026-12-01T00:00:00Z",
  windowStart: "2026-10-02",
  windowEnd: "2026-11-30",
  lookbackDays: 60,
  locations: [{ id: "l1", name: "Main" }],
  variants: [
    {
      variantId: "gid://shopify/ProductVariant/1",
      productId: "gid://shopify/Product/1",
      productTitle: "Tent",
      productCreatedAt: null,
      variantTitle: "Default Title",
      sku: "T1",
      price: 10,
      unitCost: 4,
      levels: [{ locationId: "l1", locationName: "Main", onHand: 5, available: 5, committed: 0, incoming: 0 }],
    },
  ],
  sales: { "gid://shopify/ProductVariant/1": [["2026-11-29", 3]] },
};

const request = (patch: Partial<ForecastRequest> = {}): ForecastRequest => ({
  snapshot,
  settings: DEFAULT_SETTINGS,
  overrides: new Map(),
  planning: EMPTY_PLANNING,
  allowSeasonal: true,
  locationId: null,
  limit: null,
  ...patch,
});

describe("cachedRows", () => {
  beforeEach(() => clearForecastCache());

  it("reuses the last run when nothing changed", () => {
    expect(cachedRows("a.myshopify.com", request())).toBe(cachedRows("a.myshopify.com", request({ overrides: new Map() })));
  });

  it("forecasts again when anything that feeds the forecast changes", () => {
    const first = cachedRows("a.myshopify.com", request());
    const changes: Array<Partial<ForecastRequest>> = [
      { snapshot: { ...snapshot, fetchedAt: "2026-12-02T00:00:00Z" } },
      { settings: { ...DEFAULT_SETTINGS, defaultLeadTime: 30 } },
      { overrides: new Map([["gid://shopify/ProductVariant/1", { leadTime: 3, safetyStockPct: null, targetDays: null, source: "manual" as const }]]) },
      { planning: { supplierLeadTimes: new Map(), openPoQty: new Map([["gid://shopify/ProductVariant/1", 4]]) } },
      { locationId: "l1" },
      { allowSeasonal: false },
      { limit: 0 },
    ];
    for (const change of changes) {
      expect(cachedRows("a.myshopify.com", request(change))).not.toBe(first);
    }
  });

  it("never shares rows between shops", () => {
    expect(cachedRows("a.myshopify.com", request())).not.toBe(cachedRows("b.myshopify.com", request()));
  });
});
