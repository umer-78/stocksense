import { type ActionFunctionArgs, redirect } from "react-router";

import { authenticateAdmin } from "../lib/auth";
import { getForecastContext, isAuthed } from "../lib/context.server";

/** POST: start a fresh inventory/sales sync now (the "Refresh data" button). */
export const action = async ({ request }: ActionFunctionArgs) => {
  const auth = await authenticateAdmin(request);
  if (!isAuthed(auth)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  await getForecastContext(auth, { force: true });
  return Response.json({ ok: true });
};

export const loader = () => redirect("/app");
