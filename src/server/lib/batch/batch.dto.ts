import { z } from "zod";

export const maxBatchSize = 25;

const BatchPathSchema = z.string().refine((path) => {
  if (!path.startsWith("/api/")) {
    return false;
  }

  const url = new URL(path, "http://batch.local");

  return (
    url.origin === "http://batch.local" &&
    url.pathname.startsWith("/api/") &&
    url.pathname !== "/api/batch" &&
    !url.pathname.startsWith("/api/batch/")
  );
}, "Path must target an /api/ route other than /api/batch");

const BatchFollowUpSchema = z.object({
  index: z.number().int().nonnegative(),
  field: z.string().min(1),
  param: z.string().min(1),
});

export const BatchRequest = z.object({
  requests: z
    .array(
      z.object({
        path: BatchPathSchema,
        after: BatchFollowUpSchema.optional(),
      })
    )
    .min(1)
    .max(maxBatchSize),
});

export const BatchSubResponseSchema = z.object({
  index: z.number().int().nonnegative(),
  path: z.string().optional(),
  status: z.number().int(),
  headers: z.array(z.tuple([z.string(), z.string()])),
  body: z.string().nullable(),
});

export type BatchSubResponse = z.infer<typeof BatchSubResponseSchema>;
