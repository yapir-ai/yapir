import { IdListRequest } from "@server/lib/pagination/list-filter.dto";
import type { z } from "zod";

export const ProjectSummaryListRequest = IdListRequest;

export type ProjectSummaryListRequestDto = z.infer<
  typeof ProjectSummaryListRequest
>;
