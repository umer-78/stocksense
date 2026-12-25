import { type LoaderFunctionArgs, useLoaderData, useNavigate, useSearchParams } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Card,
  Filters,
  IndexTable,
  InlineGrid,
  InlineStack,
  Link,
  Page,
  Select,
  Text,
  Tooltip,
  useBreakpoints,
  useIndexResourceState,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MissingCredentials } from "../components/MissingCredentials";
import { OrderPlanCard } from "../components/OrderPlanCard";
import { SetupGuide } from "../components/SetupGuide";
import { Sparkline } from "../components/Sparkline";
import { SyncStatus } from "../components/SyncStatus";
import { authenticateAdmin } from "../lib/auth";
import { canUseFeature, enforcePlanLimit } from "../lib/billing/plans";
import { getForecastContext, isAuthed, syncInfo } from "../lib/context.server";
import { filterRows, isSortKey, sortRows, summarize, vendorList, type DashboardSummary, type SortDirection, type SortKey } from "../lib/dashboard";
import { cachedRows } from "../lib/forecast-cache.server";
import { DUE_BUCKETS, DUE_LABEL, isDueBucket, orderByDate, orderPlan, type PlanBucket } from "../lib/order-plan";
import { getPlanningInputs } from "../lib/planning.server";
import { getVariantOverrides } from "../lib/settings.server";
import { setupSteps, type SetupStep } from "../lib/setup";
import { getSetupProgress } from "../lib/setup.server";
import { weeklyUnits } from "../lib/shopify/adapter";
import type { SyncInfo } from "../lib/sync-info";
import type { LocationInfo } from "../lib/shopify/types";

const PER_PAGE = 25;
/** Wait this long after the last keystroke before searching, so typing doesn't reload the catalog per letter. */
const SEARCH_DELAY_MS = 300;
/** Weeks in the small sales chart of each row. */
const SPARK_WEEKS = 8;

interface Row {
  variantId: string;
  sku: string;
  title: string;
  available: number;
  incoming: number;
  forecastPerDay: number;
  daysToStockout: number | null;
  status: "critical" | "low" | "ok";
  suggestedOrderQty: number;
  overridden: boolean;
  modelLabel: string | null;
  /** Date the next order should go out; null when nothing is due. */
  orderBy: string | null;
  orderInDays: number | null;
  salesAtRisk: number | null;
  /** Units sold per week, oldest first. */
  weekly: number[];
}

interface DashboardLoaderData {
  missingCredentials: boolean;
  error?: string;
  sync: SyncInfo | null;
  rows: Row[];
  total: number;
  page: number;
  summary: DashboardSummary | null;
  locations: LocationInfo[];
  locationValue: string;
  plan: string;
  overLimit: boolean;
  skuCount: number;
  limit: number | null;
  lookbackCapped: boolean;
  filters: { status: string; search: string; vendor: string; due: string };
  sort: { key: SortKey; direction: SortDirection } | null;
  vendors: string[];
  orderPlan: PlanBucket[];
  setup: SetupStep[];
}

const EMPTY: Omit<DashboardLoaderData, "missingCredentials"> = {
  sync: null,
  rows: [],
  total: 0,
  page: 1,
  summary: null,
  locations: [],
  locationValue: "all",
  plan: "free",
  overLimit: false,
  skuCount: 0,
  limit: null,
  lookbackCapped: false,
  filters: { status: "", search: "", vendor: "", due: "" },
  sort: null,
  vendors: [],
  orderPlan: [],
  setup: [],
};

function displayTitle(productTitle: string, variantTitle: string): string {
  return variantTitle && variantTitle !== "Default Title" ? `${productTitle} — ${variantTitle}` : productTitle;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const auth = await authenticateAdmin(request);
  if (!isAuthed(auth)) {
    return { missingCredentials: true, ...EMPTY } satisfies DashboardLoaderData;
  }

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const status = url.searchParams.get("status") ?? "";
  const search = url.searchParams.get("search") ?? "";
  const vendor = url.searchParams.get("vendor") ?? "";
  const dueParam = url.searchParams.get("due");
  const due = isDueBucket(dueParam) ? dueParam : "";
  const sortParam = url.searchParams.get("sort");
  const sort = isSortKey(sortParam)
    ? { key: sortParam, direction: url.searchParams.get("dir") === "desc" ? ("desc" as const) : ("asc" as const) }
    : null;

  try {
    const context = await getForecastContext(auth);
    const snapshot = context.sync.snapshot;
    const base = {
      ...EMPTY,
      missingCredentials: false,
      sync: syncInfo(context.sync),
      plan: context.plan,
      lookbackCapped: context.lookbackCapped,
      filters: { status, search, vendor, due },
      sort,
    };
    const progress = await getSetupProgress(context.shop);
    const setup = setupSteps(progress, { hasData: snapshot !== null, purchaseOrders: canUseFeature(context.plan, "poBuilder") });
    if (!snapshot) {
      return { ...base, setup } satisfies DashboardLoaderData;
    }

    // ?location=all | <location id>; absent = the location chosen in settings.
    const locationParam = url.searchParams.get("location");
    const locationId =
      locationParam === null ? context.settings.locationId : locationParam === "all" ? null : locationParam;
    const validLocation = locationId && snapshot.locations.some((l) => l.id === locationId) ? locationId : null;

    const allowedCount = enforcePlanLimit(context.plan, snapshot.variants.length);
    const [overrides, planning] = await Promise.all([getVariantOverrides(context.shop), getPlanningInputs(context.shop)]);
    const { rows: allRows, variantCount } = cachedRows(context.shop, {
      snapshot,
      settings: context.settings,
      overrides,
      allowSeasonal: canUseFeature(context.plan, "seasonality"),
      locationId: validLocation,
      limit: allowedCount.limit,
      planning,
    });

    const matching = filterRows(allRows, { status, search, vendor, due });
    const filtered = sort ? sortRows(matching, sort.key, sort.direction) : matching;
    const today = new Date();
    // A page past the end (an old link, or fewer matches than before) shows the last page instead of an empty table.
    const lastPage = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const shownPage = Math.min(page, lastPage);
    const start = (shownPage - 1) * PER_PAGE;
    const rows: Row[] = filtered.slice(start, start + PER_PAGE).map((row) => ({
      variantId: row.variant.variantId,
      sku: row.variant.sku,
      title: displayTitle(row.variant.productTitle, row.variant.variantTitle),
      available: row.variant.available,
      incoming: row.variant.incoming,
      forecastPerDay: row.forecastPerDay,
      daysToStockout: Number.isFinite(row.daysToStockout) ? row.daysToStockout : null,
      status: row.status,
      suggestedOrderQty: row.suggestedOrderQty,
      overridden: row.overridden,
      modelLabel: row.modelLabel,
      orderBy: orderByDate(row.orderInDays, today),
      orderInDays: Number.isFinite(row.orderInDays) ? row.orderInDays : null,
      salesAtRisk: row.salesAtRisk,
      weekly: weeklyUnits(snapshot, row.variant.variantId, SPARK_WEEKS),
    }));
    const limitResult = enforcePlanLimit(context.plan, variantCount);

    return {
      ...base,
      rows,
      total: filtered.length,
      page: shownPage,
      summary: summarize(allRows),
      vendors: vendorList(allRows),
      orderPlan: orderPlan(allRows.map((row) => ({ ...row, unitCost: row.variant.unitCost }))),
      setup,
      locations: snapshot.locations,
      locationValue: validLocation ?? "all",
      overLimit: limitResult.overLimit,
      skuCount: variantCount,
      limit: limitResult.limit,
    } satisfies DashboardLoaderData;
  } catch (error) {
    console.error("[stocksense] dashboard loader failed", error);
    return {
      missingCredentials: false,
      ...EMPTY,
      error: error instanceof Error ? error.message : "Failed to load inventory from Shopify",
    } satisfies DashboardLoaderData;
  }
};

const STATUS_TONE: Record<string, "critical" | "warning" | "success"> = {
  critical: "critical",
  low: "warning",
  ok: "success",
};
const STATUS_LABEL: Record<string, string> = { critical: "Reorder now", low: "Reorder soon", ok: "Healthy" };

function formatDays(days: number | null): string {
  if (days === null) {
    return "—";
  }
  if (days === 0) {
    return "Out";
  }
  return days < 1 ? "<1" : String(Math.round(days));
}

/** Amounts are in the shop's own currency, which the snapshot doesn't name, so no symbol is shown (as on Reports). */
function money(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

/** "today", or a short date such as "Jan 4". Order dates are calendar days, so they are read as UTC. */
function formatOrderBy(row: Row): string {
  if (row.orderBy === null || row.orderInDays === null) {
    return "—";
  }
  if (row.orderInDays === 0) {
    return "Today";
  }
  return new Date(`${row.orderBy}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Red: it runs out before a new order can arrive. Amber: ordering on the date shown is still in time. */
function StatusBadge({ row }: { row: Row }) {
  const label = row.status === "low" && row.orderInDays === 0 ? "Order today" : STATUS_LABEL[row.status];
  const badge = <Badge tone={STATUS_TONE[row.status]}>{label}</Badge>;
  return row.salesAtRisk ? (
    <Tooltip content={`Even if you order today, about ${money(row.salesAtRisk)} in sales is at risk before it arrives.`}>{badge}</Tooltip>
  ) : (
    badge
  );
}

function SummaryCard({ label, value, help, tone }: { label: string; value: string; help: string; tone?: "critical" | "caution" | "success" }) {
  return (
    <Card>
      <BlockStack gap="100">
        <Text as="p" variant="bodySm" tone="subdued">
          {label}
        </Text>
        <Text as="p" variant="headingLg" tone={tone}>
          {value}
        </Text>
        <Text as="p" variant="bodySm" tone="subdued">
          {help}
        </Text>
      </BlockStack>
    </Card>
  );
}

/** Table columns that can be sorted, by position. Null columns can't. */
const COLUMN_SORT: Array<SortKey | null> = ["title", null, "available", "forecast", "days", "due", null, "qty"];

/** The numeric part of a variant's Shopify id, short enough for a link. */
const shortId = (variantId: string) => variantId.replace(/^gid:\/\/shopify\/ProductVariant\//, "");

export default function Dashboard() {
  const data = useLoaderData<DashboardLoaderData>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [queryValue, setQueryValue] = useState(data.filters.search);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelSearch = useCallback(() => {
    if (searchTimer.current) {
      clearTimeout(searchTimer.current);
      searchTimer.current = null;
    }
  }, []);
  useEffect(() => cancelSearch, [cancelSearch]);

  const updateParams = useCallback(
    (patch: Record<string, string>, keepPage = false) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
      }
      if (!keepPage) {
        next.delete("page");
      }
      navigate(`/app?${next.toString()}`, { replace: true });
    },
    [navigate, searchParams],
  );

  const statusFilter = useMemo(
    () => [
      {
        key: "status",
        label: "Status",
        filter: (
          <Select
            label="Status"
            labelHidden
            value={data.filters.status}
            onChange={(value) => updateParams({ status: value })}
            options={[
              { label: "All statuses", value: "" },
              { label: "Reorder now", value: "critical" },
              { label: "Reorder soon", value: "low" },
              { label: "Healthy", value: "ok" },
            ]}
          />
        ),
      },
      {
        key: "due",
        label: "Order plan",
        filter: (
          <Select
            label="Order plan"
            labelHidden
            value={data.filters.due}
            onChange={(value) => updateParams({ due: value })}
            options={[{ label: "Any date", value: "" }, ...DUE_BUCKETS.map((bucket) => ({ label: DUE_LABEL[bucket], value: bucket }))]}
          />
        ),
      },
      {
        key: "vendor",
        label: "Vendor",
        filter: (
          <Select
            label="Vendor"
            labelHidden
            value={data.filters.vendor}
            onChange={(value) => updateParams({ vendor: value })}
            options={[{ label: "All vendors", value: "" }, ...data.vendors.map((name) => ({ label: name, value: name }))]}
          />
        ),
      },
    ],
    [data.filters.status, data.filters.vendor, data.filters.due, data.vendors, updateParams],
  );

  const { smDown } = useBreakpoints();
  const resourceIds = useMemo(() => data.rows.map((row) => ({ id: row.variantId })), [data.rows]);
  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } = useIndexResourceState(resourceIds);
  // A new page or filter shows other rows, so an old selection would be invisible.
  const shownKey = data.rows.map((row) => row.variantId).join();
  useEffect(() => clearSelection(), [shownKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (data.missingCredentials) {
    return <MissingCredentials />;
  }

  const sortIndex = data.sort ? COLUMN_SORT.indexOf(data.sort.key) : undefined;
  const applied = [
    data.filters.status && { key: "status", label: `Status: ${STATUS_LABEL[data.filters.status] ?? data.filters.status}`, onRemove: () => updateParams({ status: "" }) },
    data.filters.vendor && { key: "vendor", label: `Vendor: ${data.filters.vendor}`, onRemove: () => updateParams({ vendor: "" }) },
    data.filters.due && isDueBucket(data.filters.due) && { key: "due", label: `Order plan: ${DUE_LABEL[data.filters.due]}`, onRemove: () => updateParams({ due: "" }) },
  ].filter((filter): filter is { key: string; label: string; onRemove: () => void } => Boolean(filter));
  const totalPages = Math.max(1, Math.ceil(data.total / PER_PAGE));
  const summary = data.summary;

  return (
    <Page>
      <TitleBar title="Forelark dashboard" />
      <BlockStack gap="500">
        {data.error && (
          <Banner tone="critical" title="Could not load inventory">
            <Text as="p">{data.error}</Text>
          </Banner>
        )}

        {data.sync && <SyncStatus info={data.sync} />}

        {data.setup.length > 0 && <SetupGuide steps={data.setup} />}

        {data.overLimit && (
          <Banner tone="warning" title={`You have ${data.skuCount.toLocaleString()} variants, above your plan's limit of ${data.limit?.toLocaleString()}`}>
            <InlineStack gap="300" blockAlign="center">
              <Text as="p">Forecasts cover the first {data.limit?.toLocaleString()} variants. Upgrade to forecast everything.</Text>
              <Link url="/app/billing">Upgrade plan</Link>
            </InlineStack>
          </Banner>
        )}

        {data.lookbackCapped && (
          <Banner tone="info" title="Using the last 60 days of orders">
            <Text as="p">
              Shopify only shares the last 60 days of orders with apps unless the store grants access to all orders. Forecasts use the 60 days available.
            </Text>
          </Banner>
        )}

        {summary && (
          <>
            <InlineGrid columns={{ xs: 2, md: 4 }} gap="400">
              <SummaryCard
                label="Reorder now"
                value={summary.critical.toLocaleString()}
                help={`${summary.low.toLocaleString()} more soon`}
                tone={summary.critical > 0 ? "critical" : undefined}
              />
              <SummaryCard
                label="Sales at risk"
                value={summary.salesAtRisk > 0 ? money(summary.salesAtRisk) : "None"}
                help={
                  summary.salesAtRisk > 0
                    ? `${summary.productsAtRisk.toLocaleString()} ${summary.productsAtRisk === 1 ? "product runs" : "products run"} out before a new order could arrive`
                    : "Everything lasts until a new order arrives"
                }
                tone={summary.salesAtRisk > 0 ? "caution" : undefined}
              />
              <SummaryCard label="Units to order" value={summary.unitsToOrder.toLocaleString()} help="Across all suppliers" />
              <SummaryCard label="Order value" value={summary.orderValue > 0 ? money(summary.orderValue) : "—"} help="At cost, in your store's currency" />
            </InlineGrid>
            <OrderPlanCard plan={data.orderPlan} active={data.filters.due} onSelect={(due) => updateParams({ due })} />
          </>
        )}

        {data.sync?.hasData && (
          <Card padding="0">
            <Box padding="300" borderBlockEndWidth="025" borderColor="border">
              <InlineStack gap="300" blockAlign="center" wrap>
                <Box minWidth="220px">
                  <Select
                    label="Location"
                    labelInline
                    value={data.locationValue}
                    onChange={(value) => updateParams({ location: value })}
                    options={[
                      { label: "All locations combined", value: "all" },
                      ...data.locations.map((location) => ({ label: location.name, value: location.id })),
                    ]}
                  />
                </Box>
              </InlineStack>
            </Box>
            <Filters
              queryValue={queryValue}
              queryPlaceholder="Search SKU or product"
              onQueryChange={(value) => {
                setQueryValue(value);
                cancelSearch();
                searchTimer.current = setTimeout(() => updateParams({ search: value.trim() }), SEARCH_DELAY_MS);
              }}
              onQueryClear={() => {
                cancelSearch();
                setQueryValue("");
                updateParams({ search: "" });
              }}
              filters={statusFilter}
              appliedFilters={applied}
              onClearAll={() => {
                cancelSearch();
                setQueryValue("");
                updateParams({ status: "", search: "", vendor: "", due: "" });
              }}
            />
            {data.rows.length === 0 ? (
              <Box padding="400">
                <Text as="p">
                  {data.skuCount === 0
                    ? "No active products with tracked inventory were found at this location."
                    : "No variants match the current filters."}
                </Text>
              </Box>
            ) : (
              <IndexTable
                condensed={smDown}
                resourceName={{ singular: "variant", plural: "variants" }}
                itemCount={data.rows.length}
                selectedItemsCount={allResourcesSelected ? "All" : selectedResources.length}
                onSelectionChange={handleSelectionChange}
                promotedBulkActions={[
                  {
                    content: "Create purchase order",
                    onAction: () => navigate(`/app/purchase-orders?variants=${selectedResources.map(shortId).join(",")}`),
                  },
                ]}
                headings={[
                  { title: "Product" },
                  { title: `Sales, ${SPARK_WEEKS} weeks` },
                  { title: "Available", alignment: "end" },
                  { title: "Forecast / day", alignment: "end" },
                  { title: "Days left", alignment: "end" },
                  { title: "Order by" },
                  { title: "Status" },
                  { title: "Order qty", alignment: "end" },
                ]}
                sortable={COLUMN_SORT.map((key) => key !== null)}
                sortColumnIndex={sortIndex}
                sortDirection={data.sort?.direction === "desc" ? "descending" : "ascending"}
                defaultSortDirection="ascending"
                onSort={(index, direction) => {
                  const key = COLUMN_SORT[index];
                  if (key) updateParams({ sort: key, dir: direction === "descending" ? "desc" : "" });
                }}
                pagination={{
                  hasPrevious: data.page > 1,
                  onPrevious: () => updateParams({ page: String(data.page - 1) }, true),
                  hasNext: data.page < totalPages,
                  onNext: () => updateParams({ page: String(data.page + 1) }, true),
                  label: `${(data.page - 1) * PER_PAGE + 1}–${Math.min(data.page * PER_PAGE, data.total)} of ${data.total}`,
                }}
              >
                {data.rows.map((row, index) =>
                  smDown ? (
                  <IndexTable.Row id={row.variantId} key={row.variantId} position={index} selected={selectedResources.includes(row.variantId)}>
                    <Box padding="300">
                      <BlockStack gap="150">
                        <InlineStack align="space-between" blockAlign="start" gap="200" wrap={false}>
                          <Link url={`/app/variants/${encodeURIComponent(row.variantId)}`} monochrome removeUnderline dataPrimaryLink>
                            <Text as="span" fontWeight="semibold">
                              {row.title}
                            </Text>
                          </Link>
                          <StatusBadge row={row} />
                        </InlineStack>
                        <InlineStack align="space-between" blockAlign="end" gap="200" wrap={false}>
                          <BlockStack gap="050">
                            <Text as="span" variant="bodySm" tone="subdued">
                              {`${row.available} in stock${row.incoming > 0 ? `, ${row.incoming} on the way` : ""}, ${row.forecastPerDay.toFixed(1)} a day`}
                            </Text>
                            <Text as="span">
                              {row.suggestedOrderQty > 0
                                ? `Order ${row.suggestedOrderQty} ${row.orderInDays === 0 ? "today" : row.orderBy ? `by ${formatOrderBy(row)}` : ""}`
                                : row.daysToStockout === null
                                  ? "Nothing to order"
                                  : `Lasts about ${formatDays(row.daysToStockout)} days`}
                            </Text>
                          </BlockStack>
                          <Sparkline values={row.weekly} label={`Sales of ${row.title}`} />
                        </InlineStack>
                      </BlockStack>
                    </Box>
                  </IndexTable.Row>
                  ) : (
                  <IndexTable.Row id={row.variantId} key={row.variantId} position={index} selected={selectedResources.includes(row.variantId)}>
                    <IndexTable.Cell>
                      <BlockStack gap="050">
                        <Link url={`/app/variants/${encodeURIComponent(row.variantId)}`} monochrome removeUnderline dataPrimaryLink>
                          <Text as="span" fontWeight="semibold">
                            {row.title}
                          </Text>
                        </Link>
                        <Text as="span" variant="bodySm" tone="subdued">
                          {[row.sku, row.overridden && "custom settings"].filter(Boolean).join(" · ") || "No SKU"}
                        </Text>
                      </BlockStack>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Sparkline values={row.weekly} label={`Sales of ${row.title}`} />
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" alignment="end" numeric>
                        {row.available}
                        {row.incoming > 0 ? ` (+${row.incoming})` : ""}
                      </Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" alignment="end" numeric>
                        {row.forecastPerDay.toFixed(1)}
                      </Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" alignment="end" numeric>
                        {formatDays(row.daysToStockout)}
                      </Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" fontWeight={row.orderInDays === 0 ? "semibold" : "regular"}>
                        {formatOrderBy(row)}
                      </Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <StatusBadge row={row} />
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" alignment="end" numeric fontWeight={row.suggestedOrderQty > 0 ? "semibold" : "regular"} tone={row.suggestedOrderQty > 0 ? undefined : "subdued"}>
                        {row.suggestedOrderQty > 0 ? row.suggestedOrderQty : "—"}
                      </Text>
                    </IndexTable.Cell>
                  </IndexTable.Row>
                  ),
                )}
              </IndexTable>
            )}
          </Card>
        )}
      </BlockStack>
    </Page>
  );
}
