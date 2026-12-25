/** Signs every demo visitor in to the sample store. Changing plan just changes it: nothing is billed. */
import { redirect } from "react-router";

import { PLANS, type PlanId } from "../../app/lib/billing/plans";
import { save, state } from "../store";

export const DEMO_SHOP = "northfold-outdoor.example";

function setPlan(plan: PlanId) {
  state.plan = plan;
  save();
}

export const authenticateAdmin = async () => ({
  missingCredentials: false,
  admin: { graphql: async () => Response.json({ data: { shop: { name: "Northfold Outdoor" } } }) },
  session: { shop: DEMO_SHOP, scope: "" },
  billing: {
    check: async () => ({
      hasActivePayment: state.plan !== "free",
      appSubscriptions: state.plan === "free" ? [] : [{ id: "demo", name: PLANS[state.plan].name, status: "ACTIVE" }],
      oneTimePurchases: [],
    }),
    request: async ({ plan }: { plan: string }) => {
      setPlan(plan.toLowerCase() as PlanId);
      throw redirect("/app/billing");
    },
    cancel: async () => setPlan("free"),
  },
});
