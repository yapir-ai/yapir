import { createHmac } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";
import type { ConnectionSelect } from "@server/lib/db/schema";
import { z } from "zod";

import type { commentCreatedPayload } from "./payloads/jira/comment";
import type { issueCreatedPayload } from "./payloads/jira/issue";

const SecretsSchema = z.object({ webhookSecret: z.string() });

// Jira, as the tests see it.
export function jira(request: APIRequestContext) {
  // Delivers a webhook to Yapir, signed with the secret of the given Jira Connection.
  async function send(
    connection: Pick<ConnectionSelect, "secrets">,
    payload: ReturnType<
      typeof issueCreatedPayload | typeof commentCreatedPayload
    >,
    delivery: string
  ) {
    const body = JSON.stringify(payload);

    const { webhookSecret } = SecretsSchema.parse(
      JSON.parse(connection.secrets)
    );

    return await request.post("/api/webhooks/jira", {
      headers: {
        "content-type": "application/json",
        "x-atlassian-webhook-identifier": delivery,
        "x-hub-signature": `sha256=${createHmac("sha256", webhookSecret).update(body).digest("hex")}`,
      },
      data: body,
    });
  }

  return { send };
}
