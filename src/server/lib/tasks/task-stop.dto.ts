import { z } from "zod";

export const TaskStopParams = z.object({ taskId: z.uuid() });

export type TaskStopParamsDto = z.infer<typeof TaskStopParams>;
