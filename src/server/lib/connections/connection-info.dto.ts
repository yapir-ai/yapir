import { z } from "zod";

export const ConnectionInfoParams = z.object({
  connectionId: z.uuid().describe("The connection's ID"),
});

export type ConnectionInfoParamsDto = z.infer<typeof ConnectionInfoParams>;
