/** What a shop has set up so far, for the dashboard checklist. */
import db from "../db.server";
import type { SetupProgress } from "./setup";

export async function getSetupProgress(shop: string): Promise<SetupProgress> {
  const [settings, suppliers, ordersSent] = await Promise.all([
    db.shopSettings.count({ where: { shop } }),
    db.supplier.count({ where: { shop } }),
    db.purchaseOrder.count({ where: { shop, sentAt: { not: null } } }),
  ]);
  return { settingsSaved: settings > 0, suppliers, ordersSent };
}
