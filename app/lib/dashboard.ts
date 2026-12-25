/**
 * Dashboard domain logic: status classification, row building, sorting and
 * filtering. Pure functions so the dashboard's behavior is unit-testable
 * without a Shopify connection.
 */
import { generateForecast } from "./forecast";
import type { ForecastResult, SalesRecord } from "./forecast";
import { resolveSettings, type ForecastSettings, type VariantOverride } from "./settings";
import { dueBucket, daysUntilOrder, salesAtRisk } from "./order-plan";
import { EMPTY_PLANNING, vendorKey, withPlanning, type PlanningInputs } from "./planning";
import { inventoryForLocation, salesFor } from "./shopify/adapter";
import type { StoredSnapshot, VariantInventory } from "./shopify/types";

export type StockStatus = "critical" | "low" | "ok";

/**
 * Classify stockout urgency against the supplier lead time:
 *   critical — stockout before the next order can arrive (< lead time)
 *   low      — stockout within 2× lead time
 *   ok       — otherwise (including no stockout risk, velocity 0)
 */
export function classifyStatus(
  daysToStockout: number,
  leadTimeDays: number,
): StockStatus {
  if (!Number.isFinite(daysToStockout)) {
    return "ok";
  }
  if (daysToStockout < leadTimeDays) {
    return "critical";
  }
  if (daysToStockout < leadTimeDays * 2) {
    return "low";
  }
  return "ok";
}

/**
 * Status for a finished forecast. "critical" means an order is needed now; when
 * stock runs out within the lead time but units already on order cover the
 * suggestion (order qty 0), the item is "low": it needs watching, not ordering.
 */
export function forecastStatus(
  forecast: { daysToStockout: number; suggestedOrderQty: number; onHand?: number; incoming?: number },
  leadTimeDays: number,
): StockStatus {
  // Out of stock with nothing on order is always urgent, even when there is no
  // sales history to forecast from (velocity 0 would otherwise read as "ok").
  if (forecast.onHand !== undefined && forecast.onHand <= 0 && !((forecast.incoming ?? 0) > 0)) {
    return "critical";
  }
  const status = classifyStatus(forecast.daysToStockout, leadTimeDays);
  return status === "critical" && forecast.suggestedOrderQty === 0 ? "low" : status;
}

export interface DashboardRow {
  variant: VariantInventory;
  velocity: number;
  /** Expected units/day over the cover period (the model's forecast). */
  forecastPerDay: number;
  daysToStockout: number;
  suggestedOrderQty: number;
  status: StockStatus;
  leadTime: number;
  /** True when this variant has its own lead time / safety / cover settings. */
  overridden: boolean;
  modelLabel: string | null;
  /** The model's back-test, null when history was too short to test. */
  accuracy: { errorPct: number; baselineErrorPct: number } | null;
  reorderPoint: number;
  targetLevel: number;
  /** Days until the next order should go out (0 = today). */
  orderInDays: number;
  /** Sales missed if the order goes out today and stock runs out before it arrives. */
  unitsAtRisk: number;
  salesAtRisk: number | null;
  confidence: ForecastResult["confidence"];
  explanation: string[];
  warnings: string[];
}

export interface RowOptions {
  /** Allow the weekly-pattern model (paid plans). */
  allowSeasonal: boolean;
  /** Last full day of sales (snapshot window end). Enables model selection. */
  asOf?: string;
  override?: VariantOverride | null;
  /** Lead time from the supplier that covers this product's vendor. */
  supplierLeadTime?: number | null;
}

/** Run the forecast for one variant. Shared by the dashboard, PO builder and detail page. */
export function forecastVariant(
  variant: VariantInventory,
  salesHistory: SalesRecord[],
  settings: ForecastSettings,
  options: RowOptions,
): { forecast: ForecastResult; leadTime: number; overridden: boolean } {
  const effective = resolveSettings(settings, options.override, options.supplierLeadTime);
  const forecast = generateForecast({
    salesHistory,
    // Sellable stock: on-hand units already committed to open orders are sold.
    onHand: variant.available,
    incoming: variant.incoming,
    leadTimeDays: effective.leadTime,
    safetyStockPct: effective.safetyStockPct,
    targetDays: effective.targetDays,
    lookbackDays: settings.lookbackDays,
    asOf: options.asOf,
    availableSince: variant.productCreatedAt ?? undefined,
    method: options.asOf ? "auto" : "average",
    allowSeasonalModel: options.allowSeasonal,
    applySeasonality: options.allowSeasonal,
    safetyStockMethod: settings.safetyStockMethod,
    serviceLevel: settings.serviceLevel,
  });
  return { forecast, leadTime: effective.leadTime, overridden: effective.overridden };
}

export function buildDashboardRow(
  variant: VariantInventory,
  salesHistory: SalesRecord[],
  settings: ForecastSettings,
  options: RowOptions,
): DashboardRow {
  const { forecast, leadTime, overridden } = forecastVariant(variant, salesHistory, settings, options);
  const timing = {
    available: variant.available,
    incoming: variant.incoming,
    forecastPerDay: forecast.adjustedVelocity,
    daysToStockout: forecast.daysToStockout,
    leadTime,
    reorderPoint: forecast.reorderPoint,
    targetLevel: forecast.targetLevel,
    price: variant.price,
  };
  const risk = salesAtRisk(timing);
  const model = forecast.model;
  return {
    variant,
    velocity: forecast.velocity,
    forecastPerDay: forecast.adjustedVelocity,
    daysToStockout: forecast.daysToStockout,
    suggestedOrderQty: forecast.suggestedOrderQty,
    status: forecastStatus(forecast, leadTime),
    leadTime,
    overridden,
    modelLabel: model?.label ?? null,
    accuracy:
      model?.tested && model.errorPct !== null && model.baselineErrorPct !== null
        ? { errorPct: model.errorPct, baselineErrorPct: model.baselineErrorPct }
        : null,
    reorderPoint: forecast.reorderPoint,
    targetLevel: forecast.targetLevel,
    orderInDays: daysUntilOrder(timing),
    unitsAtRisk: risk.units,
    salesAtRisk: risk.sales,
    confidence: forecast.confidence,
    explanation: forecast.explanation,
    warnings: forecast.warnings,
  };
}

/** Forecast every variant in a snapshot at a location (null = all locations combined). */
export function buildRows(
  snapshot: StoredSnapshot,
  settings: ForecastSettings,
  overrides: Map<string, VariantOverride>,
  options: { allowSeasonal: boolean; locationId: string | null; limit?: number | null; planning?: PlanningInputs },
): { rows: DashboardRow[]; variantCount: number } {
  const inventory = inventoryForLocation(snapshot, options.locationId);
  const visible = options.limit != null ? inventory.slice(0, options.limit) : inventory;
  const planning = options.planning ?? EMPTY_PLANNING;
  const rows = visible.map((base) => {
    const { variant, supplierLeadTime } = withPlanning(base, planning);
    return buildDashboardRow(variant, salesFor(snapshot, variant.variantId), settings, {
      allowSeasonal: options.allowSeasonal,
      asOf: snapshot.windowEnd,
      override: overrides.get(variant.variantId),
      supplierLeadTime,
    });
  });
  return { rows: sortByUrgency(rows), variantCount: inventory.length };
}

const STATUS_RANK: Record<StockStatus, number> = { critical: 0, low: 1, ok: 2 };

/** Critical items first, then soonest stockout. */
export function sortByUrgency(rows: DashboardRow[]): DashboardRow[] {
  return [...rows].sort((a, b) => {
    const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    const aDays = Number.isFinite(a.daysToStockout) ? a.daysToStockout : Number.MAX_SAFE_INTEGER;
    const bDays = Number.isFinite(b.daysToStockout) ? b.daysToStockout : Number.MAX_SAFE_INTEGER;
    return aDays - bDays;
  });
}

export const SORT_KEYS = ["title", "available", "forecast", "days", "due", "qty", "risk"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";

export function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && (SORT_KEYS as readonly string[]).includes(value);
}

const SORT_VALUE: Record<Exclude<SortKey, "title">, (row: DashboardRow) => number> = {
  available: (row) => row.variant.available,
  forecast: (row) => row.forecastPerDay,
  days: (row) => row.daysToStockout,
  due: (row) => row.orderInDays,
  qty: (row) => row.suggestedOrderQty,
  risk: (row) => row.salesAtRisk ?? 0,
};

/** Sort by a column. Equal rows keep the urgency order they came in. */
export function sortRows(rows: DashboardRow[], key: SortKey, direction: SortDirection): DashboardRow[] {
  const sign = direction === "desc" ? -1 : 1;
  const compare =
    key === "title"
      ? (a: DashboardRow, b: DashboardRow) =>
          `${a.variant.productTitle} ${a.variant.variantTitle}`.localeCompare(`${b.variant.productTitle} ${b.variant.variantTitle}`)
      : (a: DashboardRow, b: DashboardRow) => {
          const x = SORT_VALUE[key](a);
          const y = SORT_VALUE[key](b);
          // "No stockout in sight" stays comparable: Infinity - Infinity is NaN.
          return x === y ? 0 : x < y ? -1 : 1;
        };
  return [...rows].sort((a, b) => sign * compare(a, b));
}

/** Vendors in the catalog, for the vendor filter: one entry per name, whatever its capitals. */
export function vendorList(rows: DashboardRow[]): string[] {
  const names = new Map<string, string>();
  for (const row of rows) {
    const key = vendorKey(row.variant.vendor);
    if (key && !names.has(key)) names.set(key, (row.variant.vendor ?? "").trim());
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}

export interface DashboardFilters {
  status: string;
  search: string;
  vendor?: string;
  /** A part of the order plan, e.g. "week" for orders due in the next 7 days. */
  due?: string;
}

export function filterRows(
  rows: DashboardRow[],
  filters: DashboardFilters,
): DashboardRow[] {
  const search = filters.search.trim().toLowerCase();
  const vendor = vendorKey(filters.vendor);
  return rows.filter((row) => {
    if (vendor && vendorKey(row.variant.vendor) !== vendor) {
      return false;
    }
    if (filters.due && dueBucket(row.orderInDays) !== filters.due) {
      return false;
    }
    if (filters.status && row.status !== filters.status) {
      return false;
    }
    if (search) {
      const haystack = `${row.variant.sku} ${row.variant.productTitle} ${row.variant.variantTitle}`.toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }
    return true;
  });
}

export interface DashboardSummary {
  critical: number;
  low: number;
  ok: number;
  /** Units the current suggestions add up to. */
  unitsToOrder: number;
  /** Cost of those units where unit cost is known. */
  orderValue: number;
  /** Sales missed while products are out of stock, if every order goes out today. */
  salesAtRisk: number;
  /** Products those missed sales come from. */
  productsAtRisk: number;
}

export function summarize(rows: DashboardRow[]): DashboardSummary {
  const summary: DashboardSummary = { critical: 0, low: 0, ok: 0, unitsToOrder: 0, orderValue: 0, salesAtRisk: 0, productsAtRisk: 0 };
  for (const row of rows) {
    summary[row.status] += 1;
    summary.unitsToOrder += row.suggestedOrderQty;
    summary.orderValue += row.suggestedOrderQty * (row.variant.unitCost ?? 0);
    if (row.salesAtRisk) {
      summary.salesAtRisk += row.salesAtRisk;
      summary.productsAtRisk += 1;
    }
  }
  return summary;
}
