import { z } from "zod";

export const paginationMaxLimit = 100;

export const paginationLimit = (maxLimit: number) =>
  z.coerce.number().int().min(1).max(maxLimit).default(10);

export const PaginationRequest = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: paginationLimit(paginationMaxLimit),
});
