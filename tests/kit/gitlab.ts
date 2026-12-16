import { expect } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import type { ConnectionSelect } from "@server/lib/db/schema";
import { Webhook } from "standardwebhooks";
import { z } from "zod";

import type { mergeRequestApprovedPayload } from "./payloads/gitlab/merge-request";

const SecretsSchema = z.object({ webhookSigningToken: z.string() });

export function gitlab(request: APIRequestContext) {
  async function send(
    connection: Pick<ConnectionSelect, "secrets">,
    payload: ReturnType<typeof mergeRequestApprovedPayload>,
    delivery: string
  ) {
    const body = JSON.stringify(payload);
    const sentAt = new Date();

    const { webhookSigningToken } = SecretsSchema.parse(
      JSON.parse(connection.secrets)
    );

    const response = await request.post("/api/webhooks/gitlab", {
      headers: {
        "content-type": "application/json",
        "webhook-id": delivery,
        "webhook-timestamp": String(Math.floor(sentAt.getTime() / 1000)),
        "webhook-signature": new Webhook(webhookSigningToken).sign(
          delivery,
          sentAt,
          body
        ),
      },
      data: body,
    });

    expect(response.status()).toBe(204);
  }

  return { send };
}
