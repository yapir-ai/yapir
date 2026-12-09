import { z } from "zod";

export const WorkItemsRouteSearch = z.object({ item: z.uuid().optional() });
