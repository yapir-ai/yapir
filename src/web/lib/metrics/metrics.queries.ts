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
import { browserTimeZone } from "./metrics.presentation";
import type { MetricsFilters } from "./metrics.route";

export const executionMetricsQuery = (metrics: ExecutionMetricsQuery) =>
  query((q) => q.from({ row: executionMetricsCollection(metrics) }));

export const effectMetricsQuery = (metrics: EffectMetricsQuery) =>
  query((q) => q.from({ row: effectMetricsCollection(metrics) }));

export const executionSeriesQuery = (
  metrics: ExecutionMetricsQuery,
  dimension: ExecutionMetricsDimension | undefined
) =>
  executionMetricsQuery(
    dimension ? { ...metrics, groupBy: [dimension] } : metrics
  );

export const effectSeriesQuery = (
  metrics: EffectMetricsQuery,
  dimension: EffectMetricsDimension | undefined
) =>
  effectMetricsQuery(
    dimension ? { ...metrics, groupBy: [dimension] } : metrics
  );

export const dailyMetrics = (
  filters: MetricsFilters
): ExecutionMetricsQuery => ({
  ...filters,
  interval: "day",
  timeZone: browserTimeZone,
});

async function preloadMetrics(
  dbClient: DbClient,
  ...queries: LiveQueryOptions[]
) {
  await Promise.all(
    queries.map(async (options) => await dbClient.preloadLiveQuery(options))
  );
}

export async function preloadCostSummary(
  dbClient: DbClient,
  filters: MetricsFilters,
  groupBy: ExecutionMetricsDimension
) {
  await preloadMetrics(
    dbClient,
    executionSeriesQuery(dailyMetrics(filters), groupBy)
  );
}

export async function preloadMetricsStats(
  dbClient: DbClient,
  filters: MetricsFilters
) {
  await preloadMetrics(
    dbClient,
    executionMetricsQuery(filters),
    effectMetricsQuery({ ...filters, groupBy: ["kind"] })
  );
}
