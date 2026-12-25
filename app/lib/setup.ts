/** The first-run checklist on the dashboard. Pure, so the rules are testable. */
export interface SetupProgress {
  /** The merchant has saved the Settings page at least once. */
  settingsSaved: boolean;
  suppliers: number;
  /** Purchase orders sent to a supplier (drafts don't count). */
  ordersSent: number;
}

export interface SetupStep {
  id: "sync" | "settings" | "supplier" | "order";
  title: string;
  detail: string;
  action: { label: string; url: string } | null;
  done: boolean;
}

export function setupSteps(progress: SetupProgress, options: { hasData: boolean; purchaseOrders: boolean }): SetupStep[] {
  const steps: SetupStep[] = [
    {
      id: "sync",
      title: "Read your products and sales",
      detail: "Forelark exports your stock and recent orders from Shopify. It only reads, never writes.",
      action: null,
      done: options.hasData,
    },
    {
      id: "settings",
      title: "Set how long your suppliers take",
      detail: "The lead time decides when each product turns to “Reorder now”. The default is 14 days.",
      action: { label: "Open settings", url: "/app/settings" },
      done: progress.settingsSaved || progress.suppliers > 0,
    },
  ];
  if (options.purchaseOrders) {
    steps.push(
      {
        id: "supplier",
        title: "Add your first supplier",
        detail: "Their lead time then applies to all of their products, and orders go to their email.",
        action: { label: "Add a supplier", url: "/app/suppliers" },
        done: progress.suppliers > 0,
      },
      {
        id: "order",
        title: "Send your first purchase order",
        detail: "Turn the reorder list into an order. Units on the way then count in every forecast.",
        action: { label: "Build an order", url: "/app/purchase-orders" },
        done: progress.ordersSent > 0,
      },
    );
  }
  return steps;
}
