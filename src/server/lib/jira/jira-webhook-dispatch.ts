import { unauthorized } from "@server/lib/errors/error.factory";
import type { EventProcessOperation } from "@server/lib/events/event-process.operation";
import { parseWebhookBody } from "@server/lib/webhooks/webhook-body";
import {
  hmacSha256Hex,
  isExpectedSecret,
} from "@server/lib/webhooks/webhook-signature";
import { z } from "zod";

import { issueSite } from "./jira-event";
import type { JiraSites } from "./jira-sites";

const payloadSchema = z.looseObject({
  webhookEvent: z.string(),
  issue: z.looseObject({ self: z.url() }).optional(),
});

// Jira signs the raw body with the webhook's secret: "sha256=<hex HMAC>".
const isSigned = (secret: string, body: string, signature: string) =>
  isExpectedSecret(signature, `sha256=${hmacSha256Hex(secret, body)}`);

export function jiraWebhookDispatch({
  jiraSites,
  eventProcessOperation,
}: {
  jiraSites: Promise<JiraSites>;
  eventProcessOperation: EventProcessOperation;
}) {
  async function execute({
    id,
    signature,
    body,
  }: {
    id: string;
    signature: string;
    body: string;
  }) {
    const payload = parseWebhookBody(payloadSchema, body);

    if (!payload.issue) {
      return;
    }

    const access = (await jiraSites).findHost(issueSite(payload.issue).host);

    if (
      !access ||
      !isSigned(access.connection.webhookSecret, body, signature)
    ) {
      throw unauthorized("WEBHOOK_SIGNATURE_INVALID");
    }

    const type = `jira.${payload.webhookEvent.replace("jira:", "")}`;
    await eventProcessOperation.execute({ id, type, payload });
  }

  return { execute };
}
