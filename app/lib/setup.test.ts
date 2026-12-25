import { describe, expect, it } from "vitest";

import { setupSteps } from "./setup";

const none = { settingsSaved: false, suppliers: 0, ordersSent: 0 };
const done = (steps: ReturnType<typeof setupSteps>) => steps.filter((s) => s.done).map((s) => s.id);

describe("setupSteps", () => {
  it("shows only the steps the plan includes", () => {
    expect(setupSteps(none, { hasData: false, purchaseOrders: false }).map((s) => s.id)).toEqual(["sync", "settings"]);
    expect(setupSteps(none, { hasData: false, purchaseOrders: true }).map((s) => s.id)).toEqual(["sync", "settings", "supplier", "order"]);
  });

  it("ticks steps off from what the shop has done", () => {
    expect(done(setupSteps(none, { hasData: true, purchaseOrders: true }))).toEqual(["sync"]);
    // A supplier brings its own lead time, so the default no longer has to be set first.
    expect(done(setupSteps({ ...none, suppliers: 1 }, { hasData: true, purchaseOrders: true }))).toEqual(["sync", "settings", "supplier"]);
    expect(done(setupSteps({ settingsSaved: true, suppliers: 1, ordersSent: 1 }, { hasData: true, purchaseOrders: true }))).toHaveLength(4);
  });
});
