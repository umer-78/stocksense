import type * as Real from "../../app/lib/context.server";
import { settings, snapshot, state } from "../store";
import { WINDOW_DAYS } from "../data";
import { DEMO_SHOP } from "./auth";

export const isAuthed = () => true;
export const currentPlan = async () => state.plan;

const sync = { syncing: false, stage: null, error: null, snapshot };

export const getForecastContext = async (_auth: unknown, options: { force?: boolean } = {}) => {
  if (options.force) snapshot.fetchedAt = new Date().toISOString();
  const current = settings();
  return {
    shop: DEMO_SHOP,
    plan: state.plan,
    settings: { ...current, lookbackDays: WINDOW_DAYS },
    requestedLookbackDays: current.lookbackDays,
    lookbackCapped: current.lookbackDays > WINDOW_DAYS,
    sync,
  };
};

export const syncInfo: () => ReturnType<typeof Real.syncInfo> = () => ({
  syncing: false,
  stage: null,
  error: null,
  fetchedAt: snapshot.fetchedAt,
  hasData: true,
});
