import { hono } from "@server/lib/hono/hono.factory";
import { describeRoute, validator } from "hono-openapi";

import { EventCatalogInfoParams } from "./event-catalog-info.dto";

export const eventCatalogRoutes = hono()
  .get(
    "/",
    describeRoute({
      operationId: "eventCatalogList",
      summary:
        "List the event types triggers can select, with the capabilities a trigger on them grants",
    }),
    async (c) =>
      c.json(await c.var.container.eventCatalogListOperation.execute())
  )
  .get(
    "/:type",
    describeRoute({
      operationId: "eventCatalogInfo",
      summary: "Read an event type, with its payload JSON Schema",
    }),
    validator("param", EventCatalogInfoParams),
    async (c) =>
      c.json(
        await c.var.container.eventCatalogInfoOperation.execute(
          c.req.valid("param")
        )
      )
  );
