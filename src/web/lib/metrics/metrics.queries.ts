import type { DbClient, LiveQueryOptions } from "@tanstack/react-db";
import { query } from "@web/lib/db/query";

import type {
  EffectMetricsDimension,
  ExecutionMetricsDimension,
} from "./metrics-dimension";
import {
  effectMetricsCollection,
  executionMetricsCollection,
} from "./metrics.collection";
import type {
  EffectMetricsQuery,
  ExecutionMetricsQuery,
} from "./metrics.collection";
import { browserTimeZone, chartGroups } from "./metrics.presentation";
import type { MetricsFilters } from "./metrics.route";

export const executionMetricsQuery = (metrics: ExecutionMetricsQuery) =>
  query((q) => q.from({ row: executionMetricsCollection(metrics) }));

export const effectMetricsQuery = (metrics: EffectMetricsQuery) =>
  query((q) => q.from({ row: effectMetricsCollection(metrics) }));

export const executionSeriesQueries = (
  metrics: ExecutionMetricsQuery,
  dimension: ExecutionMetricsDimension | undefined
) => ({
  totals: executionMetricsQuery(metrics),
  rows: executionMetricsQuery(
    dimension ? { ...metrics, groupBy: [dimension] } : metrics
  ),
});

// A chart reads the periods of its largest groups only, and the totals of each period for the remaining ones.
export function effectSeriesQueries(
  metrics: EffectMetricsQuery,
  dimension: EffectMetricsDimension | undefined,
  groups: (string | null)[]
) {
  const shown = chartGroups(groups);

  return {
    totals: effectMetricsQuery(metrics),
    rows: effectMetricsQuery(
      dimension && shown.length > 0
        ? { ...metrics, groupBy: [dimension], [dimension]: shown }
        : metrics
    ),
  };
}

export const groupTotalsQuery = (
  filters: MetricsFilters,
  groupBy: ExecutionMetricsDimension
) => executionMetricsQuery({ ...filters, groupBy: [groupBy] });

export const dailyMetrics = (
  filters: MetricsFilters
): ExecutionMetricsQuery => ({
  ...filters,
  interval: "day",
  timeZone: browserTimeZone,
});

function preloadMetrics(dbClient: DbClient, ...queries: LiveQueryOptions[]) {
  for (const options of queries) {
    void dbClient.preloadLiveQuery(options);
  }
}

export function preloadCostSummary(
  dbClient: DbClient,
  filters: MetricsFilters,
  groupBy: ExecutionMetricsDimension
) {
  preloadMetrics(
    dbClient,
    executionMetricsQuery(filters),
    groupTotalsQuery(filters, groupBy),
    ...Object.values(executionSeriesQueries(dailyMetrics(filters), groupBy))
  );
}

export function preloadMetricsStats(
  dbClient: DbClient,
  filters: MetricsFilters
) {
  preloadMetrics(
    dbClient,
    executionMetricsQuery(filters),
    effectMetricsQuery({ ...filters, groupBy: ["kind"] })
  );
}
