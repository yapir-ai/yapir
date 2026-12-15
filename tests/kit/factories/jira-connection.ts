import { connectionTable } from "@server/lib/db/schema";
import type { ConnectionSelect } from "@server/lib/db/schema";
import type { jiraConnection } from "@server/lib/jira/jira.connection";
import type { z } from "zod";

type JiraConnectionSelect = ConnectionSelect & {
  settings: z.infer<typeof jiraConnection.settings>;
};

export function jiraConnectionRow(
  override?: Partial<JiraConnectionSelect>
): JiraConnectionSelect {
  return {
    id: "01960000-0000-7000-8000-000000000811",
    type: "jira",
    settings: { url: "https://tima.atlassian.net", cloudId: "cloud-tima" },
    secrets: JSON.stringify({
      apiToken: "jira-api-token",
      webhookSecret: "jira-webhook-secret",
    }),
    ...override,
  };
}

jiraConnectionRow.table = connectionTable;
