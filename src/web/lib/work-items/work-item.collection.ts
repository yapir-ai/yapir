import { client } from "@web/lib/api";
import { collection } from "@web/lib/db/collection";
import { readListWindow } from "@web/lib/db/read-list-window";
import { parseResponse } from "hono/client";
import type { InferResponseType } from "hono/client";

export type WorkItem = InferResponseType<
  (typeof client.api)["work-items"]["$get"],
  200
>["items"][number];

export type WorkResource = WorkItem["root"];

export function workItemsCollection(projectId: string) {
  return collection(`work-items:${projectId}`, {
    queryKey: ["work-items", projectId],
    syncMode: "eager",
    refetchInterval: 15_000,
    queryFn: async ({ signal }) =>
      await readListWindow(
        async (page) =>
          await parseResponse(
            client.api["work-items"].$get(
              { query: { projectId, ...page } },
              { init: { signal } }
            )
          )
      ),
    getKey: (item) => item.id,
  });
}
