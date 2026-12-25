import { sanitizeSettings } from "../../app/lib/settings";
import type * as Real from "../../app/lib/settings.server";
import { save, settings, state } from "../store";

export const getShopSettings: typeof Real.getShopSettings = async () => ({ ...settings() });

export const saveShopSettings: typeof Real.saveShopSettings = async (_shop, values) => {
  state.settings = sanitizeSettings(values);
  save();
};

export const getVariantOverrides: typeof Real.getVariantOverrides = async () => new Map(Object.entries(state.overrides));

export const getVariantOverride: typeof Real.getVariantOverride = async (_shop, variantId) => state.overrides[variantId] ?? null;

export const saveVariantOverride: typeof Real.saveVariantOverride = async (_shop, variantId, values, source = "manual") => {
  if (values.leadTime == null && values.safetyStockPct == null && values.targetDays == null) delete state.overrides[variantId];
  else state.overrides[variantId] = { ...values, source };
  save();
};
