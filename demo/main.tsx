/**
 * The live demo: the app's real pages, forecasts and rules, on a sample store.
 * `vite.demo.config.ts` swaps the modules that talk to Shopify and the database
 * for the ones in `demo/server/`; everything else is the shipped code.
 */
import "@shopify/polaris/build/esm/styles.css";
import "./demo.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, redirect, RouterProvider, type RouteObject } from "react-router";

import { NotFound, Root } from "./shell";

// The import page checks upload sizes with Node's Buffer.
Object.assign(globalThis, { Buffer: { byteLength: (text: string) => new Blob([text]).size } });

const page = (load: () => Promise<unknown>): Partial<RouteObject> => ({
  lazy: async () => {
    const module = (await load()) as Record<string, unknown>;
    return { loader: module.loader, action: module.action, Component: module.default } as Awaited<ReturnType<Extract<RouteObject["lazy"], () => unknown>>>;
  },
});

const routes: RouteObject[] = [
  {
    path: "/",
    Component: Root,
    HydrateFallback: () => <p className="demo-loading">Loading the sample store…</p>,
    children: [
      { index: true, loader: () => redirect("/app") },
      { path: "app", ...page(() => import("../app/routes/app._index")) },
      { path: "app/reports", ...page(() => import("../app/routes/app.reports")) },
      { path: "app/purchase-orders", ...page(() => import("../app/routes/app.purchase-orders")) },
      { path: "app/purchase-orders/:id", ...page(() => import("../app/routes/app.purchase-orders_.$id")) },
      { path: "app/suppliers", ...page(() => import("../app/routes/app.suppliers")) },
      { path: "app/alerts", ...page(() => import("../app/routes/app.alerts")) },
      { path: "app/settings", ...page(() => import("../app/routes/app.settings")) },
      { path: "app/ai-assistants", ...page(() => import("../app/routes/app.ai-assistants")) },
      { path: "app/import", ...page(() => import("../app/routes/app.import")) },
      { path: "app/billing", ...page(() => import("../app/routes/app.billing")) },
      { path: "app/refresh", ...page(() => import("../app/routes/app.refresh")) },
      { path: "app/variants/:id", ...page(() => import("../app/routes/app.variants.$id")) },
      { path: "*", Component: NotFound },
    ].map((route) => ({ ...route, ErrorBoundary: NotFound }) as RouteObject),
  },
];

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={createHashRouter(routes)} />
  </StrictMode>,
);
