import { z } from "zod";

export const EventCatalogInfoParams = z.object({
  type: z
    .string()
    .describe("An event type of the catalog, such as `schedule.cron`"),
});

export type EventCatalogInfoParamsDto = z.infer<typeof EventCatalogInfoParams>;
