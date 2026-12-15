import { gitlabConnection } from "@server/lib/gitlab/gitlab.connection";
import { z } from "zod";

import { connectionFields } from "./connection.dto";

const id = z.uuidv7().optional();

export const ConnectionCreateRequest = z.discriminatedUnion("type", [
  connectionFields.github.extend({ id, type: z.literal("github") }),
  connectionFields.gitlab.extend({
    id,
    webhookSigningToken: gitlabConnection.generated.shape.webhookSigningToken
      .unwrap()
      .optional()
      .describe(
        "The secret that signs the deliveries of the webhooks that Yapir installs. Generated when absent"
      ),
    type: z.literal("gitlab"),
  }),
  connectionFields.jira.extend({ id, type: z.literal("jira") }),
]);

export type ConnectionCreateRequestDto = z.infer<
  typeof ConnectionCreateRequest
>;
