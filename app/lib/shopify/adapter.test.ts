import { describe, expect, it } from "vitest";

import { weeklyUnits } from "./adapter";
import type { StoredSnapshot } from "./types";

const snapshot = (windowStart: string, sales: StoredSnapshot["sales"]): StoredSnapshot => ({
  version: 4,
  fetchedAt: "",
  windowStart,
  windowEnd: "2026-11-30",
  lookbackDays: 60,
  locations: [],
  variants: [],
  sales,
});

describe("weeklyUnits", () => {
  it("adds up whole weeks ending on the last full day, oldest first", () => {
    const sales = { v: [["2026-11-10", 9], ["2026-11-17", 1], ["2026-11-23", 2], ["2026-11-24", 3], ["2026-11-30", 4]] as Array<[string, number]> };
    expect(weeklyUnits(snapshot("2026-10-02", sales), "v", 2)).toEqual([3, 7]);
  });

  it("only covers weeks inside the sales window", () => {
    expect(weeklyUnits(snapshot("2026-11-15", {}), "v", 8)).toEqual([0, 0]);
    expect(weeklyUnits(snapshot("", {}), "v", 8)).toEqual([]);
  });
});
