import {
  IdFilter,
  IdListRequest,
} from "@server/lib/pagination/list-filter.dto";
import { paginationLimit } from "@server/lib/pagination/pagination.dto";
import type { z } from "zod";

export const executionMessageMaxLimit = 500;

export const ExecutionMessageListRequest = IdListRequest.extend({
  limit: paginationLimit(executionMessageMaxLimit),
  taskId: IdFilter.optional(),
  executionId: IdFilter.optional(),
  automationId: IdFilter.optional(),
});

export type ExecutionMessageListRequestDto = z.infer<
  typeof ExecutionMessageListRequest
>;
