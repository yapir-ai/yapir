import { paginationMaxLimit } from "@server/lib/pagination/pagination.dto";

export async function readListWindow<T>(
  fetchPage: (page: {
    offset: string;
    limit: string;
  }) => Promise<{ items: T[] }>,
  {
    offset = 0,
    limit = Infinity,
    pageSize = paginationMaxLimit,
  }: { offset?: number; limit?: number; pageSize?: number } = {}
) {
  const items: T[] = [];

  while (items.length < limit) {
    const pageLimit = Math.min(pageSize, limit - items.length);

    const { items: pageItems } = await fetchPage({
      offset: String(offset + items.length),
      limit: String(pageLimit),
    });

    items.push(...pageItems);

    if (pageItems.length < pageLimit) {
      break;
    }
  }

  return items;
}
