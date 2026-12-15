import { z } from "zod";

export const ResourceTypeSchema = z.enum(["issue", "change_request"]);

export type ResourceType = z.infer<typeof ResourceTypeSchema>;

export const ResourceStateSchema = z.enum(["open", "merged", "closed"]);

export type ResourceState = z.infer<typeof ResourceStateSchema>;

export const ResourceActivityTypeSchema = z.enum([
  "opened",
  "pushed",
  "approved",
  "changes_requested",
  "commented",
  "merged",
  "closed",
  "reopened",
]);

export type ResourceActivityType = z.infer<typeof ResourceActivityTypeSchema>;
