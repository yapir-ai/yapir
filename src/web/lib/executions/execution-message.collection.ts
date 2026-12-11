import { executionMessageMaxLimit } from "@server/lib/executions/execution-message-list.dto";
import { client } from "@web/lib/api";
import { collection } from "@web/lib/db/collection";
import { readListWindow } from "@web/lib/db/read-list-window";
import type { UIMessage } from "ai";
import { parseResponse } from "hono/client";
import type { InferResponseType } from "hono/client";

export type ExecutionMessage = Omit<
  InferResponseType<
    (typeof client.api)["execution-messages"]["$get"],
    200
  >["items"][number],
  "message"
> & { message: UIMessage };

export function executionMessagesCollection(taskId: string) {
  return collection(`execution-messages:${taskId}`, {
    queryKey: ["execution-messages", taskId],
    syncMode: "eager",
    queryFn: async ({ signal }) => {
      const items = await readListWindow(
        async (page) =>
          await parseResponse(
            client.api["execution-messages"].$get(
              { query: { taskId, ...page } },
              { init: { signal } }
            )
          ),
        { pageSize: executionMessageMaxLimit }
      );

      return items.map((item): ExecutionMessage => {
        const message: unknown = item.message;

        return {
          ...item,
          // SAFETY: execution-message-create validates each UIMessage before persisting it.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          message: message as UIMessage,
        };
      });
    },
    getKey: (item) => item.id,
  });
}
