import { BTreeIndex } from "@tanstack/react-db";
import { client } from "@web/lib/api";
import { collection } from "@web/lib/db/collection";
import { readListWindow } from "@web/lib/db/read-list-window";
import { parseResponse } from "hono/client";

export const projectSummariesCollection = collection("project-summaries", {
  queryKey: ["projects", "summaries"],
  syncMode: "eager",
  refetchInterval: 15_000,
  autoIndex: "eager",
  defaultIndexType: BTreeIndex<string>,
  queryFn: async ({ signal }) =>
    await readListWindow(
      async (page) =>
        await parseResponse(
          client.api["project-summaries"].$get(
            { query: page },
            { init: { signal } }
          )
        )
    ),
  getKey: (summary) => summary.id,
});
