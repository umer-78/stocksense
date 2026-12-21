import { index, route, type RouteConfig } from "@react-router/dev/routes";

/**
 * Every page and endpoint, listed explicitly. The file names keep the flat
 * routes naming (a dot is a slash, `$id` is a URL parameter, a trailing `_`
 * leaves the parent layout), and the ids match what file-based routing gave
 * them. app/lib/routes.test.ts fails when a route file is missing here.
 */
export default [
  index("routes/_index/route.tsx", { id: "routes/_index" }),

  // Embedded admin pages, inside the app.tsx layout (App Bridge, Polaris, nav).
  route("app", "routes/app.tsx", [
    index("routes/app._index.tsx"),
    route("ai-assistants", "routes/app.ai-assistants.tsx"),
    route("alerts", "routes/app.alerts.tsx"),
    route("billing", "routes/app.billing.tsx"),
    route("import", "routes/app.import.tsx"),
    route("purchase-orders", "routes/app.purchase-orders.tsx"),
    route("purchase-orders/:id", "routes/app.purchase-orders_.$id.tsx"),
    route("refresh", "routes/app.refresh.tsx"),
    route("reports", "routes/app.reports.tsx"),
    route("settings", "routes/app.settings.tsx"),
    route("suppliers", "routes/app.suppliers.tsx"),
    route("variants/:id", "routes/app.variants.$id.tsx"),
  ]),

  // Shopify OAuth.
  route("auth/login", "routes/auth.login/route.tsx", { id: "routes/auth.login" }),
  route("auth/*", "routes/auth.$.tsx"),

  // Public pages and endpoints.
  route("healthz", "routes/healthz.tsx"),
  route("mcp", "routes/mcp.tsx"),
  route("privacy-policy", "routes/privacy-policy.tsx"),
  route("terms", "routes/terms.tsx"),

  // Shopify webhooks (paths match shopify.app.toml).
  route("webhooks/app/scopes_update", "routes/webhooks.app.scopes_update.tsx"),
  route("webhooks/app/uninstalled", "routes/webhooks.app.uninstalled.tsx"),
  route("webhooks/customers/data_request", "routes/webhooks.customers.data_request.tsx"),
  route("webhooks/customers/redact", "routes/webhooks.customers.redact.tsx"),
  route("webhooks/inventory_levels/update", "routes/webhooks.inventory_levels.update.tsx"),
  route("webhooks/shop/redact", "routes/webhooks.shop.redact.tsx"),
] satisfies RouteConfig;
