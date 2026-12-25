import { describe, expect, it } from "vitest";

import { daysUntilOrder, dueBucket, orderByDate, orderPlan, projectStock, salesAtRisk, type OrderTimingInput } from "./order-plan";

const base: OrderTimingInput = {
  available: 40,
  incoming: 0,
  forecastPerDay: 2,
  daysToStockout: 20,
  leadTime: 10,
  reorderPoint: 24,
  targetLevel: 64,
  price: 30,
};

describe("daysUntilOrder", () => {
  it("counts the days until stock falls to the reorder point", () => {
    expect(daysUntilOrder(base)).toBe(8);
  });

  it("is today once stock is at or under the reorder point", () => {
    expect(daysUntilOrder({ ...base, available: 24 })).toBe(0);
    expect(daysUntilOrder({ ...base, available: 0, daysToStockout: 0 })).toBe(0);
  });

  it("counts units on the way", () => {
    expect(daysUntilOrder({ ...base, available: 24, incoming: 20, daysToStockout: 12 })).toBe(10);
  });

  it("is today when stock runs out before a new order could arrive, unless what's coming covers the target", () => {
    expect(daysUntilOrder({ ...base, available: 6, incoming: 40, daysToStockout: 3 })).toBe(0);
    expect(daysUntilOrder({ ...base, available: 6, incoming: 80, daysToStockout: 3 })).toBeGreaterThan(0);
  });

  it("never says today while stock is still above the reorder point", () => {
    expect(daysUntilOrder({ ...base, available: 25 })).toBe(1);
  });

  it("has no date for a product that isn't selling", () => {
    expect(daysUntilOrder({ ...base, forecastPerDay: 0 })).toBe(Number.POSITIVE_INFINITY);
  });

  it("waits for an order of at least one unit when the lead time is longer than the cover target", () => {
    // Reorder point 90 is above the target of 64: an order at 70 in stock would be for 0 units.
    const slow = { ...base, reorderPoint: 90, available: 70, leadTime: 40, daysToStockout: 45 };
    expect(daysUntilOrder(slow)).toBe(3);
    expect(daysUntilOrder({ ...slow, available: 63 })).toBe(0);
  });
});

describe("salesAtRisk", () => {
  it("is nothing when stock outlasts the lead time", () => {
    expect(salesAtRisk(base)).toEqual({ units: 0, sales: 0 });
  });

  it("values the days between running out and the new order arriving", () => {
    expect(salesAtRisk({ ...base, daysToStockout: 4 })).toEqual({ units: 12, sales: 360 });
  });

  it("takes off units already on the way", () => {
    expect(salesAtRisk({ ...base, daysToStockout: 4, incoming: 5 }).units).toBe(7);
    expect(salesAtRisk({ ...base, daysToStockout: 4, incoming: 50 }).units).toBe(0);
  });

  it("has no value without a price, and none for a product that isn't selling", () => {
    expect(salesAtRisk({ ...base, daysToStockout: 4, price: null })).toEqual({ units: 12, sales: null });
    expect(salesAtRisk({ ...base, forecastPerDay: 0, daysToStockout: Number.POSITIVE_INFINITY }).units).toBe(0);
  });
});

describe("orderPlan", () => {
  const item = { suggestedOrderQty: 0, reorderPoint: 24, targetLevel: 64, unitCost: 5 };

  it("groups by when the order is due", () => {
    expect([0, 1, 7, 8, 14, 15, 30].map(dueBucket)).toEqual(["now", "week", "week", "fortnight", "fortnight", "month", "month"]);
    expect(dueBucket(31)).toBeNull();
    expect(dueBucket(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("uses today's suggestion for today and the refill from the reorder point later", () => {
    const plan = orderPlan([
      { ...item, orderInDays: 0, suggestedOrderQty: 12 },
      { ...item, orderInDays: 5 },
      { ...item, orderInDays: 6, unitCost: null },
      { ...item, orderInDays: 90 },
    ]);
    expect(plan.map((b) => [b.bucket, b.products, b.units, b.cost])).toEqual([
      ["now", 1, 12, 60],
      ["week", 2, 80, 200],
      ["fortnight", 0, 0, 0],
      ["month", 0, 0, 0],
    ]);
  });
});

describe("orderByDate", () => {
  it("is a calendar date, or null when nothing is due", () => {
    const today = new Date("2026-12-25T10:00:00Z");
    expect(orderByDate(0, today)).toBe("2026-12-25");
    expect(orderByDate(10, today)).toBe("2027-01-04");
    expect(orderByDate(Number.POSITIVE_INFINITY, today)).toBeNull();
  });
});

describe("projectStock", () => {
  it("runs down daily, never below zero, and adds the order after the lead time", () => {
    const points = projectStock({ available: 6, dailyForecast: [2, 2, 2, 2], forecastPerDay: 2, leadTime: 4, orderQty: 10, days: 6 });
    expect(points.map((p) => p.without)).toEqual([6, 4, 2, 0, 0, 0, 0]);
    expect(points.map((p) => p.withOrder)).toEqual([6, 4, 2, 0, 10, 8, 6]);
  });

  it("repeats the last week once the daily forecast ends", () => {
    const week = [1, 1, 1, 1, 1, 5, 5];
    const points = projectStock({ available: 100, dailyForecast: week, forecastPerDay: 2, leadTime: 30, orderQty: 0, days: 14 });
    expect(points[7].without).toBe(85);
    expect(points[14].without).toBe(70);
  });
});
