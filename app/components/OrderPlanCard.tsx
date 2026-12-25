import { BlockStack, Card, InlineGrid, Text } from "@shopify/polaris";

import { DUE_LABEL, type DueBucket, type PlanBucket } from "../lib/order-plan";

const TONE: Record<DueBucket, string> = { now: "#c5280c", week: "#b98900", fortnight: "#2c6ecb", month: "#8a8a8a" };

function count(value: number, one: string, many: string): string {
  return `${value.toLocaleString()} ${value === 1 ? one : many}`;
}

/**
 * What to order today and over the next 30 days. Each part is a button that
 * filters the table below to those products; pressing it again clears the filter.
 */
export function OrderPlanCard({ plan, active, onSelect }: { plan: PlanBucket[]; active: string; onSelect: (bucket: string) => void }) {
  const total = plan.reduce((sum, bucket) => sum + bucket.products, 0);
  return (
    <Card>
      <BlockStack gap="300">
        <BlockStack gap="050">
          <Text as="h2" variant="headingMd">
            Order plan
          </Text>
          <Text as="p" tone="subdued">
            {total === 0
              ? "Nothing needs ordering in the next 30 days at the current rate of sales."
              : "When each product reaches its reorder point. Pick a period to see its products."}
          </Text>
        </BlockStack>
        {total > 0 && (
          <>
            <div style={{ display: "flex", gap: 3, height: 10 }} aria-hidden="true">
              {plan
                .filter((bucket) => bucket.products > 0)
                .map((bucket) => (
                  <span
                    key={bucket.bucket}
                    style={{ flexGrow: bucket.products, flexBasis: 0, minWidth: 6, borderRadius: 3, background: TONE[bucket.bucket], opacity: active && active !== bucket.bucket ? 0.35 : 1 }}
                  />
                ))}
            </div>
            <InlineGrid columns={{ xs: 2, md: 4 }} gap="200">
              {plan.map((bucket) => {
                const selected = active === bucket.bucket;
                return (
                  <button
                    key={bucket.bucket}
                    type="button"
                    aria-pressed={selected}
                    disabled={bucket.products === 0}
                    onClick={() => onSelect(selected ? "" : bucket.bucket)}
                    style={{
                      font: "inherit",
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 8,
                      cursor: bucket.products === 0 ? "default" : "pointer",
                      border: `1px solid ${selected ? "#303030" : "#e3e3e3"}`,
                      background: selected ? "#f1f1f1" : "#fff",
                    }}
                  >
                    <BlockStack gap="050">
                      <Text as="span" variant="bodySm" tone="subdued">
                        <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, marginRight: 6, background: TONE[bucket.bucket] }} />
                        {DUE_LABEL[bucket.bucket]}
                      </Text>
                      <Text as="span" variant="headingMd">
                        {count(bucket.products, "product", "products")}
                      </Text>
                      <Text as="span" variant="bodySm" tone="subdued">
                        {bucket.products === 0
                          ? "Nothing due"
                          : `${bucket.bucket === "now" ? "" : "about "}${count(Math.round(bucket.units), "unit", "units")}${
                              bucket.cost > 0 ? `, ${Math.round(bucket.cost).toLocaleString()} at cost` : ""
                            }`}
                      </Text>
                    </BlockStack>
                  </button>
                );
              })}
            </InlineGrid>
          </>
        )}
      </BlockStack>
    </Card>
  );
}
