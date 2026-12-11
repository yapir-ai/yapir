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

export const BatchRequest = z.object({
  requests: z
    .array(z.object({ path: BatchPathSchema }))
    .min(1)
    .max(maxBatchSize),
});

export const BatchSubResponseSchema = z.object({
  index: z.number().int().nonnegative(),
  status: z.number().int(),
  headers: z.array(z.tuple([z.string(), z.string()])),
  body: z.string().nullable(),
});

export type BatchSubResponse = z.infer<typeof BatchSubResponseSchema>;
