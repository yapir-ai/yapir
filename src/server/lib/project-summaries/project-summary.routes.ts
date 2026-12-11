import { hono } from "@server/lib/hono/hono.factory";
import { describeRoute, validator } from "hono-openapi";

import { ProjectSummaryListRequest } from "./project-summary-list.dto";

export const projectSummaryRoutes = hono().get(
  "/",
  describeRoute({
    operationId: "projectSummaryList",
    summary:
      "List the summaries of the projects you can read: the IDs of their repositories and their latest execution",
  }),
  validator("query", ProjectSummaryListRequest),
  async (c) =>
    c.json(
      await c.var.container.projectSummaryListOperation.execute(
        c.req.valid("query")
      )
    )
);
