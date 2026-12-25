import { applyReceipt, daysOverdue, expectedArrival, poTotals, statusAfterReceiving } from "../../app/lib/purchase-orders";
import type * as Real from "../../app/lib/purchase-orders.server";
import { nextId, save, state, type DemoOrder } from "../store";

function summary(po: DemoOrder, defaultLeadTime: number, now: Date): Real.PoSummary {
  const supplier = state.suppliers.find((s) => s.id === po.supplierId) ?? null;
  const leadTimeDays = supplier?.leadTimeDays ?? defaultLeadTime;
  const expected = expectedArrival(po.sentAt, leadTimeDays);
  const totals = poTotals(po.lines);
  return {
    id: po.id,
    number: po.number,
    status: po.status,
    supplierName: supplier?.name ?? null,
    createdAt: po.createdAt,
    sentAt: po.sentAt,
    lineCount: po.lines.length,
    units: totals.units,
    receivedUnits: po.lines.reduce((sum, line) => sum + line.receivedQty, 0),
    cost: totals.cost,
    missingCost: totals.missingCost,
    expectedAt: expected?.toISOString() ?? null,
    overdueDays: daysOverdue(po.status, expected, now),
    leadTimeDays,
  };
}

const find = (id: number) => state.orders.find((po) => po.id === id);

export const listPurchaseOrders: typeof Real.listPurchaseOrders = async (_shop, defaultLeadTime, take = 50, now = new Date()) =>
  [...state.orders]
    .sort((a, b) => b.number - a.number)
    .slice(0, take)
    .map((po) => summary(po, defaultLeadTime, now));

export const getPurchaseOrder: typeof Real.getPurchaseOrder = async (_shop, id, defaultLeadTime, now = new Date()) => {
  const po = find(id);
  if (!po) return null;
  const supplier = state.suppliers.find((s) => s.id === po.supplierId);
  return {
    ...summary(po, defaultLeadTime, now),
    note: po.note,
    closedAt: po.closedAt,
    supplier: supplier ? { id: supplier.id, name: supplier.name, email: supplier.email } : null,
    lines: po.lines.map((line) => ({ ...line })),
  };
};

export const createPurchaseOrder: typeof Real.createPurchaseOrder = async (_shop, input) => {
  const id = nextId();
  state.orders.push({
    id,
    number: Math.max(0, ...state.orders.map((po) => po.number)) + 1,
    status: "draft",
    supplierId: state.suppliers.some((s) => s.id === input.supplierId) ? input.supplierId : null,
    note: input.note,
    createdAt: new Date().toISOString(),
    sentAt: null,
    closedAt: null,
    lines: input.lines.map((line) => ({ ...line, id: nextId(), receivedQty: 0 })),
  });
  save();
  return id;
};

export const markSent: typeof Real.markSent = async (_shop, id) => {
  const po = find(id);
  if (po?.status !== "draft") return;
  po.status = "sent";
  po.sentAt = new Date().toISOString();
  save();
};

export const receive: typeof Real.receive = async (_shop, id, receipt) => {
  const po = find(id);
  if (!po || !["sent", "partial", "received"].includes(po.status)) return;
  const updated = applyReceipt(po.lines, receipt);
  po.lines = po.lines.map((line, i) => ({ ...line, receivedQty: updated[i].receivedQty }));
  po.status = statusAfterReceiving(po.lines);
  po.closedAt = po.status === "received" ? new Date().toISOString() : null;
  save();
};

export const cancel: typeof Real.cancel = async (_shop, id) => {
  const po = find(id);
  if (!po || !["draft", "sent", "partial"].includes(po.status)) return;
  po.status = "cancelled";
  po.closedAt = new Date().toISOString();
  save();
};

export const deleteDraft: typeof Real.deleteDraft = async (_shop, id) => {
  state.orders = state.orders.filter((po) => po.id !== id || po.status !== "draft");
  save();
};
