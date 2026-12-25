import type * as Real from "../../app/lib/setup.server";
import { state } from "../store";

export const getSetupProgress: typeof Real.getSetupProgress = async () => ({
  settingsSaved: state.settings !== null,
  suppliers: state.suppliers.length,
  ordersSent: state.orders.filter((po) => po.sentAt).length,
});
