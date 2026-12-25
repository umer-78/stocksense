/**
 * What the demo remembers, in place of the app's database: kept in this
 * browser only. "Start over" clears it.
 */
import type { PlanId } from "../app/lib/billing/plans";
import type { PoStatus } from "../app/lib/purchase-orders";
import { DEFAULT_SETTINGS, type ForecastSettings, type VariantOverride } from "../app/lib/settings";
import type { SupplierRecord } from "../app/lib/suppliers";
import type { StoredSnapshot } from "../app/lib/shopify/types";
import { sampleSnapshot } from "./data";

const KEY = "forelark.demo.v1";
const DAY = 86_400_000;

export interface DemoOrder {
  id: number;
  number: number;
  status: PoStatus;
  supplierId: number | null;
  note: string | null;
  createdAt: string;
  sentAt: string | null;
  closedAt: string | null;
  lines: Array<{ id: number; variantId: string; sku: string; title: string; qty: number; receivedQty: number; unitCost: number | null }>;
}

export interface DemoAlert {
  id: number;
  variantId: string;
  createdAt: string;
  available: number;
  daysToStockout: number | null;
  suggestedOrderQty: number;
  flowSent: boolean;
}

export interface DemoImport {
  id: number;
  shop: string;
  fileName: string;
  rowCount: number;
  data: string;
  createdAt: Date;
}

interface State {
  plan: PlanId;
  settings: ForecastSettings | null;
  overrides: Record<string, VariantOverride>;
  suppliers: SupplierRecord[];
  orders: DemoOrder[];
  alerts: DemoAlert[];
  keyHint: string | null;
  nextId: number;
}

export const snapshot: StoredSnapshot = sampleSnapshot(new Date());
export const imports: DemoImport[] = [];

function variant(sku: string) {
  return snapshot.variants.find((v) => v.sku === sku)!;
}

function fresh(): State {
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * DAY).toISOString();
  const line = (id: number, sku: string, qty: number, receivedQty = 0) => {
    const v = variant(sku);
    const title = v.variantTitle === "Default Title" ? v.productTitle : `${v.productTitle} — ${v.variantTitle}`;
    return { id, variantId: v.variantId, sku, title, qty, receivedQty, unitCost: v.unitCost };
  };
  return {
    plan: "pro",
    settings: null,
    overrides: { [variant("KIT-FIR-TIN").variantId]: { leadTime: 5, safetyStockPct: 0.3, targetDays: 21, source: "manual" } },
    suppliers: [
      { id: 1, name: "Tarn & Fell", vendor: "Tarn & Fell", email: "orders@tarnandfell.example", leadTimeDays: 21, notes: "Tents ship by sea in spring." },
      { id: 2, name: "Kestrel Footwear", vendor: "Kestrel Footwear", email: "trade@kestrel.example", leadTimeDays: 14, notes: null },
      { id: 3, name: "Loomwell", vendor: "Loomwell", email: "hello@loomwell.example", leadTimeDays: 10, notes: null },
      { id: 4, name: "Brightwater Supply", vendor: "Brightwater Supply", email: "sales@brightwater.example", leadTimeDays: 7, notes: null },
    ],
    orders: [
      { id: 1, number: 1, status: "received", supplierId: 4, note: null, createdAt: ago(31), sentAt: ago(31), closedAt: ago(23), lines: [line(101, "WTR-FLT-01", 60, 60), line(102, "LGT-LAN-01", 40, 40)] },
      { id: 2, number: 2, status: "partial", supplierId: 2, note: "Split delivery is fine.", createdAt: ago(18), sentAt: ago(17), closedAt: null, lines: [line(103, "SHO-TRL-10", 60, 30), line(104, "SHO-APP-10", 40, 40)] },
      { id: 3, number: 3, status: "sent", supplierId: 3, note: null, createdAt: ago(4), sentAt: ago(4), closedAt: null, lines: [line(105, "TOP-FLC-L", 40), line(106, "TOP-MER-S", 30)] },
    ],
    alerts: [
      { id: 1, variantId: variant("KIT-STV-01").variantId, createdAt: ago(0.2), available: 0, daysToStockout: 0, suggestedOrderQty: 62, flowSent: true },
      { id: 2, variantId: variant("SHO-TRL-09").variantId, createdAt: ago(0.9), available: 13, daysToStockout: 5, suggestedOrderQty: 74, flowSent: true },
      { id: 3, variantId: variant("TNT-RDG2-MOS").variantId, createdAt: ago(2.4), available: 14, daysToStockout: 8.8, suggestedOrderQty: 47, flowSent: false },
    ],
    keyHint: null,
    nextId: 1000,
  };
}

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return { ...fresh(), ...(JSON.parse(saved) as Partial<State>) };
  } catch {
    // Private windows can block storage; the demo then lasts until the tab closes.
  }
  return fresh();
}

export const state: State = load();

export function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Kept in memory only.
  }
}

export function reset(): void {
  Object.assign(state, fresh());
  imports.length = 0;
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem("forelark.setupGuideHidden");
  } catch {
    // Nothing was stored.
  }
}

export function nextId(): number {
  state.nextId += 1;
  return state.nextId;
}

export const settings = (): ForecastSettings => state.settings ?? { ...DEFAULT_SETTINGS };
