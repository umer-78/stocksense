import type * as Real from "../../app/lib/alerts.server";
import { snapshot, state } from "../store";

export const listAlerts: typeof Real.listAlerts = async () =>
  state.alerts.flatMap((alert) => {
    const variant = snapshot.variants.find((v) => v.variantId === alert.variantId);
    if (!variant) return [];
    const title = variant.variantTitle === "Default Title" ? variant.productTitle : `${variant.productTitle} — ${variant.variantTitle}`;
    return [{ ...alert, title, sku: variant.sku }];
  });
