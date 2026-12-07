import { hono } from "@server/lib/hono/hono.factory";
import { describeRoute, validator } from "hono-openapi";

import { WorkItemListRequest } from "./work-item-list.dto";

export const workItemRoutes = hono().get(
  "/",
  describeRoute({
    operationId: "workItemList",
    summary:
      "List the work items of a project, latest first: each is an issue with the change requests that agents opened for it, or a change request alone, with what actors did on them",
  }),
  validator("query", WorkItemListRequest),
  async (c) =>
    c.json(
      await c.var.container.workItemListOperation.execute(c.req.valid("query"))
    )
);
