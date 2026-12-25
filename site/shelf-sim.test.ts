import { describe as group, expect, it } from "vitest";

import { CAPACITY, DAYS, LEAD_TIME, REORDER_POINT, describe, simulate } from "./shelf-sim";

group("the shelf on the home page", () => {
  it("never runs out when the order goes out at the reorder point", () => {
    const days = simulate("forelark");
    expect(days).toHaveLength(DAYS + 1);
    expect(Math.min(...days.map((d) => d.stock))).toBeGreaterThan(0);
    expect(days.at(-1)!.missed).toBe(0);
    const ordered = days.find((d) => d.ordered)!;
    expect(ordered.stock).toBeLessThanOrEqual(REORDER_POINT);
    expect(days.find((d) => d.arrived)!.day).toBe(ordered.day + LEAD_TIME);
  });

  it("runs out and misses sales when it is ordered by eye", () => {
    const days = simulate("eye");
    expect(days.some((d) => d.stock === 0)).toBe(true);
    expect(days.at(-1)!.missed).toBeGreaterThan(0);
  });

  it("orders once, and never holds more than the shelf does", () => {
    for (const mode of ["forelark", "eye"] as const) {
      const days = simulate(mode);
      expect(days.filter((d) => d.ordered)).toHaveLength(1);
      expect(Math.max(...days.map((d) => d.stock))).toBeLessThanOrEqual(CAPACITY);
      days.forEach((_, i) => expect(describe(days, i, mode)).not.toMatch(/NaN|undefined/));
    }
  });
});
