/**
 * When to order, and what waiting costs.
 *
 * The forecast says how much to order today. These helpers add the two
 * questions a buyer asks next: "when do I have to order this?" and "what do I
 * lose if I'm already late?". Pure functions, so every rule is testable.
 */

export interface OrderTimingInput {
  /** Sellable units now. */
  available: number;
  /** Units already on order. */
  incoming: number;
  /** Expected units sold per day. */
  forecastPerDay: number;
  daysToStockout: number;
  leadTime: number;
  reorderPoint: number;
  /** Stock level an order tops up to (cover demand + safety stock). */
  targetLevel: number;
  price: number | null;
}

/**
 * Whole days until the next order should go out: 0 means today, Infinity means
 * nothing is selling.
 *
 * Stock on hand plus stock on order is compared with the reorder point (the
 * usual "inventory position" rule). When the lead time is longer than the cover
 * target, the reorder point can sit above the level an order tops up to; then
 * the order is due once it would be for at least one unit.
 */
export function daysUntilOrder(input: OrderTimingInput): number {
  if (!(input.forecastPerDay > 0)) {
    return Number.POSITIVE_INFINITY;
  }
  const position = Math.max(0, input.available) + Math.max(0, input.incoming);
  const threshold = Math.min(input.reorderPoint, input.targetLevel - 1);
  // Running out before a new order could arrive is due now, whatever is on the way:
  // Shopify doesn't say when incoming units land.
  const runsOutFirst = input.daysToStockout < input.leadTime && position < input.targetLevel;
  if (position <= threshold || runsOutFirst) {
    return 0;
  }
  // Rounded down: ordering a few hours early is safer than a few hours late.
  return Math.max(1, Math.floor((position - threshold) / input.forecastPerDay));
}

export interface AtRisk {
  /** Units that would have sold while the shelf is empty. */
  units: number;
  /** Those units at the current price; null when the price is unknown. */
  sales: number | null;
}

/**
 * Sales missed between running out and a new order arriving, if the order goes
 * out today. Units already on order are assumed to arrive in time, so this is
 * the low end: Shopify doesn't say when they are due.
 */
export function salesAtRisk(input: OrderTimingInput): AtRisk {
  const emptyDays = Math.max(0, input.leadTime - Math.max(0, input.daysToStockout));
  if (!Number.isFinite(emptyDays) || !(input.forecastPerDay > 0)) {
    return { units: 0, sales: input.price == null ? null : 0 };
  }
  const units = Math.max(0, emptyDays * input.forecastPerDay - Math.max(0, input.incoming));
  return { units, sales: input.price == null ? null : units * input.price };
}

export const DUE_BUCKETS = ["now", "week", "fortnight", "month"] as const;
export type DueBucket = (typeof DUE_BUCKETS)[number];

export const DUE_LABEL: Record<DueBucket, string> = {
  now: "Order today",
  week: "Next 7 days",
  fortnight: "In 8 to 14 days",
  month: "In 15 to 30 days",
};

export function isDueBucket(value: unknown): value is DueBucket {
  return typeof value === "string" && (DUE_BUCKETS as readonly string[]).includes(value);
}

/** Which part of the order plan a product belongs to; null when nothing is due within 30 days. */
export function dueBucket(days: number): DueBucket | null {
  if (days <= 0) return "now";
  if (days <= 7) return "week";
  if (days <= 14) return "fortnight";
  if (days <= 30) return "month";
  return null;
}

export interface PlanItem {
  orderInDays: number;
  suggestedOrderQty: number;
  reorderPoint: number;
  targetLevel: number;
  unitCost: number | null;
}

export interface PlanBucket {
  bucket: DueBucket;
  products: number;
  units: number;
  cost: number;
}

/**
 * Products, units and cost to order now and over the next 30 days. An order due
 * later is sized as it will be on its day, when stock has fallen to the reorder
 * point.
 */
export function orderPlan(items: PlanItem[]): PlanBucket[] {
  const buckets = new Map<DueBucket, PlanBucket>(
    DUE_BUCKETS.map((bucket) => [bucket, { bucket, products: 0, units: 0, cost: 0 }]),
  );
  for (const item of items) {
    const bucket = dueBucket(item.orderInDays);
    if (!bucket) continue;
    const units = bucket === "now" ? item.suggestedOrderQty : Math.max(1, item.targetLevel - item.reorderPoint);
    const entry = buckets.get(bucket)!;
    entry.products += 1;
    entry.units += units;
    entry.cost += units * (item.unitCost ?? 0);
  }
  return DUE_BUCKETS.map((bucket) => buckets.get(bucket)!);
}

/** Calendar date (YYYY-MM-DD) `days` after `today`; null when nothing is due. */
export function orderByDate(days: number, today: Date): string | null {
  if (!Number.isFinite(days)) {
    return null;
  }
  return new Date(today.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export interface ProjectionPoint {
  day: number;
  /** Stock if nothing is ordered. */
  without: number;
  /** Stock if the suggested order goes out today and arrives after the lead time. */
  withOrder: number;
}

/**
 * Expected stock for each of the next `days` days. `dailyForecast` covers the
 * first weeks; later days repeat its last 7 days, which keeps a weekly pattern.
 */
export function projectStock(input: {
  available: number;
  dailyForecast: number[];
  forecastPerDay: number;
  leadTime: number;
  orderQty: number;
  days: number;
}): ProjectionPoint[] {
  const { dailyForecast, forecastPerDay } = input;
  const demandOn = (index: number): number => {
    if (dailyForecast.length === 0) return Math.max(0, forecastPerDay);
    if (index < dailyForecast.length) return Math.max(0, dailyForecast[index]);
    const week = dailyForecast.slice(-7);
    return Math.max(0, week[(index - dailyForecast.length) % week.length]);
  };
  const start = Math.max(0, input.available);
  const points: ProjectionPoint[] = [{ day: 0, without: start, withOrder: start + (input.leadTime <= 0 ? input.orderQty : 0) }];
  for (let day = 1; day <= input.days; day += 1) {
    const demand = demandOn(day - 1);
    const previous = points[day - 1];
    const arriving = input.leadTime > 0 && day === Math.ceil(input.leadTime) ? input.orderQty : 0;
    points.push({
      day,
      without: Math.max(0, previous.without - demand),
      withOrder: Math.max(0, previous.withOrder - demand) + arriving,
    });
  }
  return points;
}
