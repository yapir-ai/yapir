import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@web/components/ui/chart";
import type { ChartConfig } from "@web/components/ui/chart";
import { useId, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { DimensionValue, groupOf } from "./metrics-dimension";
import type { MetricsDimension, MetricsGroupRow } from "./metrics-dimension";
import {
  chartColors,
  chartGroups,
  windowPeriods,
} from "./metrics.presentation";
import type { MetricsInterval } from "./metrics.presentation";

function remainderLabel(
  dimension: MetricsDimension | undefined,
  groups: (string | null)[]
) {
  if (!dimension) {
    return "Total";
  }

  if (groups.length > chartColors) {
    return "Other";
  }

  return groups.includes(null) ? (
    <DimensionValue dimension={dimension} value={null} plain />
  ) : undefined;
}

export function MetricsChart<T extends MetricsGroupRow>({
  rows,
  totals,
  groups,
  measure,
  dimension,
  interval,
  format,
  allowDecimals = false,
  layout = "narrow",
}: {
  rows: T[];
  totals: T[];
  groups: (string | null)[];
  measure: (row: T) => number;
  dimension?: MetricsDimension;
  interval: MetricsInterval;
  format: (value: number) => string;
  allowDecimals?: boolean;
  layout?: "narrow" | "grid";
}) {
  const shown = dimension ? chartGroups(groups) : [];
  const remainder = remainderLabel(dimension, groups);
  const config: ChartConfig = {};

  for (const [index, group] of shown.entries()) {
    config[`s${index}`] = {
      label: <DimensionValue dimension={dimension!} value={group} plain />,
      color: `var(--chart-${index + 1})`,
    };
  }

  // Recharts sorts the legend by data key: the remainder takes the key after the shown groups.
  if (remainder) {
    config[`s${shown.length}`] = {
      label: remainder,
      color: `var(--chart-${shown.length + 1})`,
    };
  }

  const rowsByDate = new Map<string, T[]>();

  for (const row of rows) {
    if (!row.date) {
      continue;
    }

    const list = rowsByDate.get(row.date);

    if (list) {
      list.push(row);
    } else {
      rowsByDate.set(row.date, [row]);
    }
  }

  const totalsByDate = new Map<string, number>();

  for (const row of totals) {
    if (!row.date) {
      continue;
    }

    totalsByDate.set(
      row.date,
      (totalsByDate.get(row.date) ?? 0) + measure(row)
    );
  }

  const maxPeriodTotal = Math.max(0, ...totalsByDate.values());

  const data = windowPeriods(interval).map((date) => {
    const periodRows = rowsByDate.get(date) ?? [];
    const total = totalsByDate.get(date) ?? 0;

    const values = shown.map((group) => {
      let groupTotal = 0;

      for (const row of periodRows) {
        if (groupOf(row, dimension) === group) {
          groupTotal += measure(row);
        }
      }

      return groupTotal;
    });

    let shownTotal = 0;

    for (const value of values) {
      shownTotal += value;
    }

    const rest = total - shownTotal;

    return {
      date,
      ...Object.fromEntries(values.map((value, index) => [`s${index}`, value])),
      // The same costs summed in another order differ by a few ulps.
      [`s${shown.length}`]: Math.max(0, Math.round(rest * 1e9) / 1e9),
    };
  });

  const maxLabelLength = Math.max(
    format(0).length,
    format(maxPeriodTotal).length,
    format(maxPeriodTotal * 1.25).length
  );

  const yAxisWidth = Math.max(36, maxLabelLength * 7 + 12);

  const id = useId().replaceAll(/[^a-zA-Z0-9]/gu, "");
  const [tooltipMounted, setTooltipMounted] = useState(false);

  const entries = Object.entries(config);

  const initialWidth = estimateChartWidth(layout);

  return (
    <div
      className="grid gap-3"
      onPointerEnter={() => setTooltipMounted(true)}
      onFocus={() => setTooltipMounted(true)}
    >
      <ChartContainer
        config={config}
        initialDimension={{ width: initialWidth, height: 192 }}
        className="aspect-auto h-48 w-full"
      >
        <AreaChart accessibilityLayer data={data}>
          <defs>
            {entries.map(([series]) => (
              <linearGradient
                key={series}
                id={`${id}-${series}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor={`var(--color-${series})`}
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor={`var(--color-${series})`}
                  stopOpacity={0.1}
                />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval={Math.max(0, Math.floor(data.length / 7))}
            tick={renderXAxisTick}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={yAxisWidth}
            interval={0}
            allowDecimals={allowDecimals}
            tick={(props) => renderYAxisTick(props, format)}
          />
          {tooltipMounted && (
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(date) =>
                    // SAFETY: the x axis plots the string dates of the chart data.
                    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
                    dateLabel(date as string)
                  }
                  valueFormatter={format}
                />
              }
            />
          )}
          {entries.map(([series]) => (
            <Area
              key={series}
              dataKey={series}
              type="monotone"
              stackId="metrics"
              stroke={`var(--color-${series})`}
              fill={`url(#${id}-${series})`}
              fillOpacity={0.4}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ChartContainer>
      {dimension && entries.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
          {entries.map(([series, item], index) => (
            <div key={series} className="flex items-center gap-1.5">
              <div
                className={`h-2 w-2 shrink-0 rounded-xs ${chartSwatches[index] ?? ""}`}
              />
              {item.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const chartSwatches = [
  "bg-chart-1",
  "bg-chart-2",
  "bg-chart-3",
  "bg-chart-4",
  "bg-chart-5",
] as const;

const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});

const dateLabel = (date: string) =>
  dateFormat.format(new Date(`${date}T00:00`));

interface AxisTickProps {
  x?: number | string;
  y?: number | string;
  payload?: { value: string | number };
}

function renderXAxisTick({ x, y, payload }: AxisTickProps) {
  return (
    <text
      x={x}
      y={y}
      dy="0.71em"
      textAnchor="middle"
      className="fill-muted-foreground"
    >
      {payload ? dateLabel(String(payload.value)) : ""}
    </text>
  );
}

function renderYAxisTick(
  { x, y, payload }: AxisTickProps,
  format: (value: number) => string
) {
  return (
    <text
      x={x}
      y={y}
      dy="0.355em"
      textAnchor="end"
      className="fill-muted-foreground"
    >
      {payload ? format(Number(payload.value)) : ""}
    </text>
  );
}

function estimateChartWidth(layout: "narrow" | "grid") {
  const insetWidth =
    document.querySelector('[data-slot="sidebar-inset"]')?.clientWidth ?? 1184;

  const contentWidth = Math.max(320, insetWidth - 32);

  if (layout === "grid") {
    return Math.round((Math.min(contentWidth, 1152) - 16) / 2 - 32);
  }

  return Math.round(Math.min(contentWidth, 768) - 32);
}
