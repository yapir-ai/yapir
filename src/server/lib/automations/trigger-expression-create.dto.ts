import { z } from "zod";

import { expressionTriggerSchema } from "./automation.dto";

export const TriggerExpressionCreateRequest = expressionTriggerSchema
  .pick({ type: true })
  .extend({
    text: z
      .string()
      .trim()
      .min(1)
      .describe("The condition to write, in plain words, in CEL or in both"),
  });

export type TriggerExpressionCreateRequestDto = z.infer<
  typeof TriggerExpressionCreateRequest
>;
