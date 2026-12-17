import { connectionTable } from "@server/lib/db/schema";
import type { ConnectionSelect } from "@server/lib/db/schema";

export function gitlabConnectionRow(
  override?: Partial<ConnectionSelect>
): ConnectionSelect {
  return {
    id: "01960000-0000-7000-8000-000000000821",
    type: "gitlab",
    settings: { url: "https://gitlab.com" },
    secrets: JSON.stringify({
      token: "gitlab-token",
      webhookSigningToken: `whsec_${btoa("gitlab-webhook-signing-token")}`,
    }),
    ...override,
  };
}

gitlabConnectionRow.table = connectionTable;
