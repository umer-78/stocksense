import type * as Real from "../../app/lib/api-keys.server";
import { save, state } from "../store";

export const getApiKeyInfo: typeof Real.getApiKeyInfo = async () =>
  state.keyHint ? { hint: state.keyHint, createdAt: new Date().toISOString(), lastUsedAt: null } : null;

/** Shows the page's flow; the demo has no server, so this key opens nothing. */
export const createApiKey: typeof Real.createApiKey = async () => {
  state.keyHint = "demo_key";
  save();
  return "demo_key_that_opens_nothing";
};

export const revokeApiKey: typeof Real.revokeApiKey = async () => {
  state.keyHint = null;
  save();
};
