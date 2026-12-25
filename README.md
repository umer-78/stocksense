# Forelark

Inventory forecasting for Shopify — a "Stocky replacement" for merchants who
need to know what to reorder and when, with the math shown for every number.

Stocky, Shopify's native inventory app, shut down on August 31, 2026. Forelark
fills part of that gap: it reads a store's real sales history from the Shopify
Admin API, computes sales velocity per variant, projects days-to-stockout, and
suggests reorder quantities — and explains every recommendation in plain
English.

[![Forelark's home page: a 3D shelf that runs down over 30 days next to the headline](docs/images/landing.jpg)](https://umer-78.github.io/stocksense/)

**[Try the live demo](https://umer-78.github.io/stocksense/demo/)**: the real app on an
invented store, running in your browser. No sign-up and no Shopify store needed.
Website: https://umer-78.github.io/stocksense/

| What to order, and when | Why, in plain sentences |
| --- | --- |
| [![Dashboard with sales at risk and an order plan](docs/images/app-dashboard.webp)](https://umer-78.github.io/stocksense/demo/) | [![Product page with projected stock with and without an order](docs/images/app-product.webp)](https://umer-78.github.io/stocksense/demo/) |
| **One draft per supplier** | **How good the forecast is** |
| [![Purchase order builder splitting products by supplier](docs/images/app-orders.webp)](https://umer-78.github.io/stocksense/demo/) | [![Forecast accuracy report next to a plain average](docs/images/app-reports.webp)](https://umer-78.github.io/stocksense/demo/) |

<sub>Pictures from the live demo. The store, its products and its sales are invented.</sub>

## Features

- **Forecasting model, built from scratch.** For each variant the app fits a
  simple average, a recent 4-week average, exponential smoothing, a damped
  trend model, a Holt-Winters weekly-pattern model (paid plans) and a Croston
  model for slow sellers, back-tests them on the last 4 weeks of sales, and
  uses the most accurate (`app/lib/forecast/models.ts`, `backtest.ts`). On a
  seeded simulated catalog this halves 14-day demand error versus a plain
  average (`benchmark.test.ts`). No external AI service; it runs in the app.
- **Explainable numbers.** Every recommendation comes with the figures behind
  it: sales, chosen method and its tested accuracy, lead-time demand, safety
  stock, reorder point and order quantity (`app/lib/forecast/forecast.ts`).
- **Dashboard.** Variants ranked by stockout risk with 8 weeks of sales in each
  row, sortable columns, and filters for location, status, vendor and search.
  Select rows to start a purchase order from them.
- **Order plan.** The date each product should be ordered by, grouped into
  today, the next 7, 14 and 30 days with units and cost, plus the sales at risk
  when a product will run out before a new order could arrive
  (`app/lib/order-plan.ts`).
- **Variant page.** Projected stock with and without the suggested order, the
  sales chart with the forecast, stock by location, and per-product lead time /
  safety stock / cover overrides that recompute live.
- **First-run checklist.** Walks a new shop from the first sync to its first
  sent order, showing only what its plan includes (`app/lib/setup.ts`).
- **Safety stock two ways.** A percentage of lead-time demand, or sized from
  measured forecast error for a chosen service level.
- **Suppliers.** One record per supplier (email, lead time, notes), linked to
  Shopify product vendors. A supplier's lead time applies to all its products
  unless a product has its own (`app/lib/suppliers.ts`, `settings.ts`).
- **Purchase orders.** Build from the reorder list (one supplier's products, or a
  mix that is split into one draft per supplier), save as PO-0001, PO-0002…, send to the supplier (pre-filled email
  or copy), receive in full or per line, cancel or delete drafts, CSV export.
  Open orders count as incoming stock in every forecast
  (`app/lib/purchase-orders.ts`, `planning.ts`).
- **Late orders.** Each sent order is expected one supplier lead time after it
  was sent. Orders past that date are flagged on the purchase-order list, and
  the order page drafts a follow-up email to the supplier with how late it is
  and how much has arrived (`app/lib/purchase-orders.ts`).
- **Reports.** ABC analysis (the products earning the first 80% of revenue,
  the next 15% and the rest), dead stock (in stock with no sales in the sales
  window, valued at cost) and overstock (more than three times the cover
  target, with the excess units and their cost), each with a CSV download, and
  forecast accuracy: how far off the forecasts were on the store's own last
  weeks next to a plain average (`app/lib/reports.ts`, `app/routes/app.reports.tsx`).
- **Fast on large catalogs.** A forecast run is kept in memory until the data or
  a setting changes, so filters, search and paging don't forecast the whole
  catalog again (`app/lib/forecast-cache.server.ts`).
- **Low-stock alerts.** The `inventory_levels/update` webhook re-checks the
  variant; when it turns "Reorder now" Forelark logs an alert (at most once a
  day per variant) and fires the Shopify Flow trigger "Item needs reordering"
  (`extensions/reorder-alert/`), so merchants can email, Slack or tag from Flow.
- **AI assistants (MCP).** Pro shops can create an API key and connect any AI
  assistant or MCP client to `/mcp` (read-only tools: stock summary, reorder list,
  variant forecast, purchase orders — `app/lib/mcp.ts`). Keys are stored only
  as scrypt hashes; the endpoint caps request size and batch length and
  rate-limits per address and per shop (`app/lib/rate-limit.ts`).
- **Stocky CSV import.** Parser for `Stocky - Variants.csv` and
  `Stocky - Purchase Orders.csv`; lead times from the variants export can be
  applied to matching SKUs.
- **Shopify data via bulk operations.** Catalog and orders are read with bulk
  exports (no query-cost limits), cached as a gzipped snapshot in Postgres and
  refreshed every 6 hours or on demand (`app/lib/shopify/snapshot.server.ts`).
- **Plans and billing.** Free (100 variants) / Growth $19/mo (2,000, suppliers,
  purchase orders, alerts) / Pro $49/mo (unlimited, AI assistants), billed through Shopify with 14-day trials. Limits are
  enforced server-side (`app/lib/billing/plans.ts`).
- **Privacy.** All three mandated GDPR webhooks implemented; uninstall deletes
  the shop's data. No customer data or order details are stored.

## Architecture

- **React Router 7** (framework mode) — routes in `app/routes/`, lazy
  Shopify auth helpers in `app/lib/auth.ts`
- **Shopify App React Router** (`@shopify/shopify-app-react-router`) — OAuth, Admin API
  GraphQL, billing, webhooks; API version `2026-07`
- **Polaris** (`@shopify/polaris` v13) — UI components
- **Prisma + Postgres** (Supabase free tier) — sessions, per-shop settings, Stocky imports,
  suppliers, purchase orders, alerts, API key hashes, privacy event log (`prisma/schema.prisma`)
- **Forecast engine** (`app/lib/forecast/`) — pure TypeScript, no framework
  dependencies: velocity, models, back-test selection, stockout, reorder,
  and the `generateForecast` orchestrator that produces the explanations
- **Shopify data layer** (`app/lib/shopify/`) — bulk-operation exports,
  streaming JSONL parsers, a sync state machine persisted in Postgres, and an
  adapter from the stored snapshot to domain types

The forecast engine never sees Shopify types — it only receives
`SalesRecord[]` and plain numbers, which is why it's fully unit-testable.

## Getting started

Prerequisites: Node.js (see `engines` in `package.json`), a Shopify Partner
account, a development store, and the Shopify CLI.

```shell
npm install
npm run setup        # prisma generate && prisma migrate deploy (needs DATABASE_URL in .env)
npm run dev          # shopify app dev — tunnel + local dev server
```

Set the environment variables from `.env.example` (the Shopify CLI fills most
of them during `shopify app dev`).

## Tests and checks

```shell
npm test             # vitest
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run build        # react-router build
npm run build:demo   # the live demo, into docs/demo/
npm run build:site   # the home page's 3D shelf, into docs/shelf.js
```

`docs/demo/` and `docs/shelf.js` are built files that GitHub Pages serves, so run
the last two and commit the result after changing the app's pages, `demo/` or `site/`.
The demo is the shipped pages, forecasts and rules; only the modules that talk to
Shopify and the database are swapped for in-browser ones (`vite.demo.config.ts`).

Tests cover the forecast engine (velocity, every model, back-test selection,
an accuracy benchmark on a simulated catalog, full forecasts), the bulk-export
parsers and sync state machine, plan enforcement, dashboard logic, the Stocky
parser and lead-time matching, PO CSV export, import limits, and the
uninstall/GDPR webhooks.

## Deployment

See **[DEPLOY.md](DEPLOY.md)** — a copy-paste runbook for Render + Supabase
(free tier), the marketing site's custom domain and Google Search Console
setup, and the free GitHub workflows (CodeQL, site checks).

To publish on the Shopify App Store, follow **[APP_STORE_LISTING.md](APP_STORE_LISTING.md)**:
pre-submission checklist, listing text, pricing, screenshots and reviewer instructions.

## Marketing

- **Website:** [`docs/`](docs/) on GitHub Pages —
  <https://umer-78.github.io/stocksense/>. Landing page, the live demo, a Stocky
  replacement guide, a free reorder point calculator (one product or a pasted list), `sitemap.xml` and `robots.txt`.
  Checked by `.github/workflows/site.yml` (broken links + Lighthouse).
- **[marketing/](marketing/)** — App Store listing draft, outreach drafts
  (Shopify Community, Reddit, email, launch announcement), and the revenue math
  behind the $1,000/month target.

## Project status

Unlisted-first launch planned (installable by direct link, not in App Store
search), then public review (30–50 day queue). See `.ai/plan.md` for the
current step and the roadmap (per-variant settings overrides, ShopifyQL sales
history, multi-instance cache).

## License

[MIT](LICENSE)
