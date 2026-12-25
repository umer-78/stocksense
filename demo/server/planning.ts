import { openQtyByVariant, supplierLeadTimeMap } from "../../app/lib/planning";
import type * as Real from "../../app/lib/planning.server";
import { state } from "../store";

export const getPlanningInputs: typeof Real.getPlanningInputs = async () => ({
  supplierLeadTimes: supplierLeadTimeMap(state.suppliers),
  openPoQty: openQtyByVariant(state.orders.flatMap((po) => po.lines.map((line) => ({ ...line, status: po.status })))),
});
