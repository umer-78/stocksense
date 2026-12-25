import { BlockStack, InlineStack, Text } from "@shopify/polaris";
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { projectStock } from "../lib/order-plan";
import { useElementWidth } from "./useElementWidth";

const DAY_MS = 86_400_000;
const HEIGHT = 220;
const PAD = { left: 40, right: 12, top: 14, bottom: 24 };

const COLOR = { without: "#c5280c", withOrder: "#2c6ecb", reorder: "#8a6100", grid: "#e3e3e3", text: "#616161" };

function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

function Swatch({ color, dashed, children }: { color: string; dashed?: boolean; children: string }) {
  return (
    <InlineStack gap="150" blockAlign="center" wrap={false}>
      <span style={{ width: 16, borderTop: `3px ${dashed ? "dashed" : "solid"} ${color}` }} />
      <Text as="span" variant="bodySm" tone="subdued">
        {children}
      </Text>
    </InlineStack>
  );
}

/**
 * Expected stock over the coming weeks: what happens if nothing is ordered, and
 * what the suggested order does. Hover, tap or use the arrow keys to read a day.
 */
export function StockProjection({
  available,
  incoming,
  dailyForecast,
  forecastPerDay,
  leadTime,
  orderQty,
  reorderPoint,
  startDay,
}: {
  available: number;
  /** Units already on order. Their arrival date isn't known, so the chart leaves them out and says so. */
  incoming: number;
  dailyForecast: number[];
  forecastPerDay: number;
  leadTime: number;
  orderQty: number;
  reorderPoint: number;
  /** UTC midnight of today, in ms. */
  startDay: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(720);
  const days = Math.min(120, Math.max(30, Math.ceil(leadTime) + 21));
  const points = useMemo(
    () => projectStock({ available, dailyForecast, forecastPerDay, leadTime, orderQty, days }),
    [available, dailyForecast, forecastPerDay, leadTime, orderQty, days],
  );
  const [active, setActive] = useState<number | null>(null);

  const max = Math.max(1, reorderPoint, ...points.map((p) => Math.max(p.without, p.withOrder)));
  const plotWidth = Math.max(80, width - PAD.left - PAD.right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (day: number) => PAD.left + (day / days) * plotWidth;
  const y = (value: number) => PAD.top + plotHeight - (value / max) * plotHeight;
  const path = (key: "without" | "withOrder") => points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.day).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(" ");

  const emptyDay = points.find((p) => p.without <= 0)?.day ?? null;
  const arrives = orderQty > 0 && leadTime <= days ? Math.ceil(leadTime) : null;
  const emptyWithOrder = arrives === null ? 0 : points.filter((p) => p.day > 0 && p.day < arrives && p.withOrder <= 0).length;
  const read = active === null ? null : points[active];

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const day = Math.round(((event.clientX - box.left - PAD.left) / plotWidth) * days);
    setActive(Math.min(days, Math.max(0, day)));
  };
  const step = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setActive((day) => Math.min(days, Math.max(0, (day ?? 0) + (event.key === "ArrowRight" ? 1 : -1))));
  };

  const onTheWay = incoming > 0 ? `, not counting the ${incoming} on the way` : "";
  const summary =
    emptyDay === null
      ? `Stock lasts more than ${days} days without an order.`
      : `Without an order, stock runs out around ${shortDate(startDay + emptyDay * DAY_MS)}${onTheWay}.${
          arrives !== null
            ? ` An order placed today arrives around ${shortDate(startDay + arrives * DAY_MS)}${
                emptyWithOrder > 0 ? `, after about ${emptyWithOrder} ${emptyWithOrder === 1 ? "day" : "days"} with none left.` : ", in time."
              }`
            : ""
        }`;

  return (
    <BlockStack gap="200">
      <Text as="p">{summary}</Text>
      <div ref={ref} style={{ width: "100%" }}>
        {/* The arrow keys move the reading, so the picture takes focus. */}
        {/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */}
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`Projected stock for the next ${days} days. ${summary}`}
          tabIndex={0}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={step}
          style={{ display: "block", touchAction: "pan-y" }}
        >
          {/* eslint-enable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */}
          {[0, 0.5, 1].map((part) => (
            <g key={part}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(max * part)} y2={y(max * part)} stroke={COLOR.grid} />
              <text x={PAD.left - 8} y={y(max * part) + 4} fontSize="11" textAnchor="end" fill={COLOR.text}>
                {Math.round(max * part)}
              </text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((part) => {
            const day = Math.round(days * part);
            return (
              <text key={part} x={x(day)} y={HEIGHT - 6} fontSize="11" fill={COLOR.text} textAnchor={part === 0 ? "start" : part === 1 ? "end" : "middle"}>
                {day === 0 ? "Today" : shortDate(startDay + day * DAY_MS)}
              </text>
            );
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(reorderPoint)} y2={y(reorderPoint)} stroke={COLOR.reorder} strokeDasharray="4 4" />
          {arrives !== null && <path d={path("withOrder")} fill="none" stroke={COLOR.withOrder} strokeWidth="2.5" strokeLinejoin="round" />}
          <path d={path("without")} fill="none" stroke={COLOR.without} strokeWidth="2.5" strokeDasharray={arrives !== null ? "6 4" : undefined} strokeLinejoin="round" />
          {emptyDay !== null && <circle cx={x(emptyDay)} cy={y(0)} r="5" fill={COLOR.without} stroke="#fff" strokeWidth="2" />}
          {arrives !== null && <circle cx={x(arrives)} cy={y(points[arrives].withOrder)} r="5" fill={COLOR.withOrder} stroke="#fff" strokeWidth="2" />}
          {read && (
            <g pointerEvents="none">
              <line x1={x(read.day)} x2={x(read.day)} y1={PAD.top} y2={PAD.top + plotHeight} stroke="#8a8a8a" />
              <circle cx={x(read.day)} cy={y(read.without)} r="4" fill={COLOR.without} />
              {arrives !== null && <circle cx={x(read.day)} cy={y(read.withOrder)} r="4" fill={COLOR.withOrder} />}
            </g>
          )}
        </svg>
      </div>
      <InlineStack gap="400" blockAlign="center">
        <Swatch color={COLOR.without} dashed={arrives !== null}>
          {"If you don't order"}
        </Swatch>
        {arrives !== null ? <Swatch color={COLOR.withOrder}>{`If you order ${orderQty} today`}</Swatch> : null}
        <Swatch color={COLOR.reorder} dashed>
          {`Reorder point (${reorderPoint})`}
        </Swatch>
      </InlineStack>
      <div aria-live="polite" style={{ minHeight: 20 }}>
        <Text as="p" variant="bodySm" tone="subdued">
          {read
            ? `${read.day === 0 ? "Today" : shortDate(startDay + read.day * DAY_MS)}: ${Math.round(read.without)} left without an order${
                arrives !== null ? `, ${Math.round(read.withOrder)} with it` : ""
              }.`
            : "Move over the chart to read a day."}
        </Text>
      </div>
    </BlockStack>
  );
}
