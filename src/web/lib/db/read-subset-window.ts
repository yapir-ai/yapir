import {
  IdFilter,
  TimestampFilter,
} from "@server/lib/pagination/list-filter.dto";
import { paginationMaxLimit } from "@server/lib/pagination/pagination.dto";
import {
  parseOrderByExpression,
  parseWhereExpression,
} from "@tanstack/query-db-collection";
import type { LoadSubsetOptions } from "@tanstack/react-db";
import { z } from "zod";

import { readListWindow } from "./read-list-window";

interface Filter {
  field: string;
  values: string[];
}

interface SubsetContract<T> {
  scope?: string;
  equality: string[];
  unique?: string[];
  timestamps?: string[];
  sort?: Record<string, (row: T) => string>;
}

interface PrefixRead<T> {
  at: number;
  items: T[];
  exhausted: boolean;
  boundaryValue: string | undefined;
  boundaryComplete: boolean;
}

const prefixTtlMs = 1500;
const recentPrefixes = new Map<string, PrefixRead<unknown>>();

function getFreshPrefix<T>(key: string): PrefixRead<T> | undefined {
  const cached = recentPrefixes.get(key);

  if (!cached || Date.now() - cached.at >= prefixTtlMs) {
    return undefined;
  }

  // SAFETY: prefix keys include the collection scope, which uniquely fixes the row type T.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return cached as PrefixRead<T>;
}

function filterKey(filters: Map<string, string[]>, omitField?: string) {
  return [...filters.entries()]
    .filter(([field]) => field !== omitField)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([field, values]) => `${field}=${values.join(",")}`)
    .join("&");
}

function matchCachedBoundary<T extends { id: string }>(
  contract: SubsetContract<T>,
  filters: Map<string, string[]>,
  boundaryField: string | undefined,
  compare: (left: T, right: T) => number,
  offset: number,
  limit: number | undefined
): T[] | undefined {
  if (
    !contract.scope ||
    !boundaryField ||
    filters.get(boundaryField)?.length !== 1
  ) {
    return undefined;
  }

  const value = filters.get(boundaryField)![0]!;

  const readField =
    boundaryField === "id"
      ? (row: T) => row.id
      : contract.sort?.[boundaryField];

  if (!readField) {
    return undefined;
  }

  const rest = filterKey(filters, boundaryField);

  for (const order of ["desc", "asc"] as const) {
    const cached = getFreshPrefix<T>(
      `${contract.scope}|${boundaryField}|${order}|${rest}`
    );

    if (cached?.boundaryComplete && cached.boundaryValue === value) {
      return cached.items
        .filter((row) => readField(row) === value)
        .toSorted(compare)
        .slice(offset, limit === undefined ? undefined : offset + limit);
    }
  }

  return undefined;
}

async function readUniqueSubset<T extends { id: string }>(
  fetchPage: (
    params: Record<string, string | string[]>
  ) => Promise<{ items: T[] }>,
  params: Record<string, string | string[]>,
  uniqueField: string,
  ids: string[],
  sorting: {
    params: { sort: string; order: string };
    compare: (left: T, right: T) => number;
  },
  offset: number,
  limit: number | undefined
) {
  const uniqueIds = [...new Set(ids)];
  const requests = [];

  for (let start = 0; start < uniqueIds.length; start += paginationMaxLimit) {
    const batch = uniqueIds.slice(start, start + paginationMaxLimit);
    requests.push(
      fetchPage({
        ...params,
        [uniqueField]: batch,
        ...sorting.params,
        offset: "0",
        limit: String(batch.length),
      })
    );
  }

  const pages = await Promise.all(requests);

  return pages
    .flatMap((page) => page.items)
    .toSorted(sorting.compare)
    .slice(offset, limit === undefined ? undefined : offset + limit);
}

function subsetFilters(
  where: LoadSubsetOptions["where"],
  equality: string[],
  timestamps: string[],
  unique: string[]
) {
  const Comparison = z.tuple([
    z.tuple([z.enum([...equality, ...timestamps])]),
    z.array(z.string()),
  ]);

  function comparison(field: (string | number)[], values: string[]): Filter[] {
    const [[name], members] = Comparison.parse([field, values]);

    if (members.length === 0) {
      return [{ field: name, values: [] }];
    }

    if (timestamps.includes(name)) {
      return [{ field: name, values: TimestampFilter.parse(members) }];
    }

    const ids = z.array(z.uuid()).parse(members);

    if (!unique.includes(name) && ids.length > 0) {
      IdFilter.parse(ids);
    }

    return [{ field: name, values: ids }];
  }

  return (
    parseWhereExpression<Filter[]>(where, {
      handlers: {
        eq: (field: (string | number)[], value: string) =>
          comparison(field, [value]),
        in: comparison,
        and: (...filters: Filter[][]) => filters.flat(),
      },
    }) ?? []
  );
}

function subsetOrder<T extends { id: string }>(
  orderBy: LoadSubsetOptions["orderBy"],
  fields: SubsetContract<T>["sort"]
) {
  const sorts = parseOrderByExpression(orderBy);

  if (sorts.length > 2) {
    throw new Error("Unsupported resource ordering");
  }

  if (sorts.length < 2 && sorts[0]?.field.join(".") !== "id") {
    sorts.push({ field: ["id"], direction: "desc", nulls: "last" });
  }

  const sortFields = new Map(
    Object.entries({
      id: (row: T) => row.id,
      ...fields,
    })
  );

  const ordering = sorts.map((sort, index) => {
    const field = sort.field.join(".");
    const read = sortFields.get(field);

    if (
      !read ||
      (index > 0 && (field !== "id" || sort.direction !== "desc")) ||
      (sort.stringSort !== undefined && sort.stringSort !== "lexical")
    ) {
      throw new Error("Unsupported resource ordering");
    }

    return { read, direction: sort.direction };
  });

  const params = {
    sort: sorts[0]?.field.join(".") ?? "id",
    order: sorts[0]?.direction ?? "desc",
  };

  function compare(left: T, right: T) {
    for (const { read, direction } of ordering) {
      const leftValue = read(left);
      const rightValue = read(right);

      if (leftValue !== rightValue) {
        const comparison = leftValue < rightValue ? -1 : 1;

        return direction === "asc" ? comparison : -comparison;
      }
    }

    return 0;
  }

  const readPrimarySort = sortFields.get(params.sort)!;

  return { params, compare, readPrimarySort };
}

function collectFilters(
  where: LoadSubsetOptions["where"],
  equality: string[],
  timestamps: string[],
  unique: string[]
) {
  const filters = new Map<string, string[]>();

  for (const { field, values } of subsetFilters(
    where,
    equality,
    timestamps,
    unique
  )) {
    const previous = filters.get(field);
    filters.set(
      field,
      previous ? previous.filter((value) => values.includes(value)) : values
    );
  }

  return filters;
}

function recordPrefix<T extends { id: string }>(
  prefixKey: string,
  fetched: T[],
  items: T[],
  fetchLimit: number,
  limit: number,
  probeNext: boolean,
  sortField: string,
  unique: string[],
  readPrimarySort: (row: T) => string
) {
  const exhausted = fetched.length < fetchLimit;
  const last = items.at(-1);
  const boundaryValue = last ? readPrimarySort(last) : undefined;
  const next = probeNext ? fetched[limit] : undefined;

  recentPrefixes.set(prefixKey, {
    at: Date.now(),
    items,
    exhausted,
    boundaryValue,
    boundaryComplete:
      exhausted ||
      unique.includes(sortField) ||
      (next !== undefined && readPrimarySort(next) !== boundaryValue),
  });
}

function prefixCacheKey<T>(
  contract: SubsetContract<T>,
  timestampSubset: boolean,
  sort: { sort: string; order: string },
  filters: Map<string, string[]>
) {
  return contract.scope && !timestampSubset
    ? `${contract.scope}|${sort.sort}|${sort.order}|${filterKey(filters)}`
    : undefined;
}

function isExhaustedContinuation(
  prefixKey: string | undefined,
  offset: number
) {
  if (!prefixKey || offset <= 0) {
    return false;
  }

  const cached = getFreshPrefix(prefixKey);

  return Boolean(cached?.exhausted && offset >= cached.items.length);
}

function shouldProbeNext(
  prefixKey: string | undefined,
  offset: number,
  limit: number | undefined,
  timestamps: string[],
  sortField: string
) {
  return Boolean(
    prefixKey &&
    offset === 0 &&
    limit !== undefined &&
    limit < paginationMaxLimit &&
    timestamps.includes(sortField)
  );
}

/** ID and timestamp tie-group reads may be unbounded; lists require a window. */
export async function readSubsetWindow<T extends { id: string }>(
  fetchPage: (
    params: Record<string, string | string[]>
  ) => Promise<{ items: T[] }>,
  options: LoadSubsetOptions | undefined,
  contract: SubsetContract<T>
) {
  const { offset = 0, limit, where, orderBy } = options ?? {};
  const sorting = subsetOrder<T>(orderBy, contract.sort);
  const timestamps = contract.timestamps ?? [];
  const unique = ["id", ...(contract.unique ?? [])];

  const filters = collectFilters(where, contract.equality, timestamps, unique);

  if ([...filters.values()].some((values) => values.length === 0)) {
    return [];
  }

  const params = Object.fromEntries(filters);
  const uniqueField = unique.find((field) => filters.has(field));

  const boundaryField =
    uniqueField ?? timestamps.find((field) => filters.has(field));

  const cachedBoundary = matchCachedBoundary(
    contract,
    filters,
    boundaryField,
    sorting.compare,
    offset,
    limit
  );

  if (cachedBoundary) {
    return cachedBoundary;
  }

  if (uniqueField) {
    return await readUniqueSubset(
      fetchPage,
      params,
      uniqueField,
      filters.get(uniqueField)!,
      sorting,
      offset,
      limit
    );
  }

  const timestampSubset = timestamps.some((field) => filters.has(field));

  if (!timestampSubset && (limit === undefined || !Number.isFinite(limit))) {
    throw new Error("Resource lists require a bounded window");
  }

  const prefixKey = prefixCacheKey(
    contract,
    timestampSubset,
    sorting.params,
    filters
  );

  if (isExhaustedContinuation(prefixKey, offset)) {
    return [];
  }

  const probeNext = shouldProbeNext(
    prefixKey,
    offset,
    limit,
    timestamps,
    sorting.params.sort
  );

  const fetchLimit = probeNext ? limit! + 1 : limit;

  // A timestamp equality reads the complete tie group requested by TanStack DB.
  // Cursor expressions are optional hints; these endpoints use offset instead.
  const fetched = await readListWindow(
    async (page) =>
      await fetchPage({
        ...params,
        ...sorting.params,
        ...page,
      }),
    { offset, limit: fetchLimit }
  );

  const items = probeNext ? fetched.slice(0, limit) : fetched;

  if (prefixKey && offset === 0 && limit !== undefined) {
    recordPrefix(
      prefixKey,
      fetched,
      items,
      fetchLimit!,
      limit,
      probeNext,
      sorting.params.sort,
      unique,
      sorting.readPrimarySort
    );
  }

  return items;
}
