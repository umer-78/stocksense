import type * as Real from "../../app/lib/suppliers.server";
import { nextId, save, state } from "../store";

export const listSuppliers: typeof Real.listSuppliers = async () => [...state.suppliers].sort((a, b) => a.name.localeCompare(b.name));

export const getSupplier: typeof Real.getSupplier = async (_shop, id) => state.suppliers.find((s) => s.id === id) ?? null;

export const createSupplier: typeof Real.createSupplier = async (_shop, values) => {
  const id = nextId();
  state.suppliers.push({ id, ...values });
  save();
  return id;
};

export const updateSupplier: typeof Real.updateSupplier = async (_shop, id, values) => {
  const index = state.suppliers.findIndex((s) => s.id === id);
  if (index < 0) return false;
  state.suppliers[index] = { id, ...values };
  save();
  return true;
};

export const deleteSupplier: typeof Real.deleteSupplier = async (_shop, id) => {
  state.suppliers = state.suppliers.filter((s) => s.id !== id);
  for (const po of state.orders) if (po.supplierId === id) po.supplierId = null;
  save();
};
