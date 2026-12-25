/**
 * Keeps the last forecast run per shop in memory.
 *
 * Every dashboard filter, page turn and search used to forecast the whole
 * catalog again (over a second for 2,000 variants on a fast machine). The
 * result only changes when the snapshot, the settings, the per-product
 * overrides, the suppliers or the open orders change, so those make the key.
 */
import { buildRows, type DashboardRow } from "./dashboard";
import type { PlanningInputs } from "./planning";
import type { ForecastSettings, VariantOverride } from "./settings";
import type { StoredSnapshot } from "./shopify/types";

export interface CachedRows {
  rows: DashboardRow[];
  variantCount: number;
}

export interface ForecastRequest {
  snapshot: StoredSnapshot;
  settings: ForecastSettings;
  overrides: Map<string, VariantOverride>;
  planning: PlanningInputs;
  allowSeasonal: boolean;
  locationId: string | null;
  limit: number | null;
}

/** Shops kept in memory, and views (locations, plans) per shop. */
const MAX_SHOPS = 25;
const MAX_VIEWS = 4;

const cache = new Map<string, Map<string, CachedRows>>();

const sorted = <V>(map: Map<string, V>): Array<[string, V]> => [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

export function forecastKey(request: ForecastRequest): string {
  return JSON.stringify([
    request.snapshot.version,
    request.snapshot.fetchedAt,
    request.snapshot.windowEnd,
    request.settings,
    request.allowSeasonal,
    request.locationId,
    request.limit,
    sorted(request.overrides),
    sorted(request.planning.supplierLeadTimes),
    sorted(request.planning.openPoQty),
  ]);
}

/** Forecast rows for a shop, sorted by urgency; computed once per change. Treat them as read-only. */
export function cachedRows(shop: string, request: ForecastRequest): CachedRows {
  const key = forecastKey(request);
  const views = cache.get(shop) ?? new Map<string, CachedRows>();
  const hit = views.get(key);
  // Re-inserting keeps the most recently used shop and view last.
  cache.delete(shop);
  cache.set(shop, views);
  if (hit) {
    views.delete(key);
    views.set(key, hit);
    return hit;
  }
  const result = buildRows(request.snapshot, request.settings, request.overrides, {
    allowSeasonal: request.allowSeasonal,
    locationId: request.locationId,
    limit: request.limit,
    planning: request.planning,
  });
  views.set(key, result);
  if (views.size > MAX_VIEWS) {
    views.delete(views.keys().next().value!);
  }
  if (cache.size > MAX_SHOPS) {
    cache.delete(cache.keys().next().value!);
  }
  return result;
}

export function clearForecastCache(shop?: string): void {
  if (shop) cache.delete(shop);
  else cache.clear();
}
