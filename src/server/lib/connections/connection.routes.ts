import { hono } from "@server/lib/hono/hono.factory";
import { describeRoute, validator } from "hono-openapi";

import { ConnectionCreateRequest } from "./connection-create.dto";
import { ConnectionInfoParams } from "./connection-info.dto";
import { ConnectionListRequest } from "./connection-list.dto";
import { ConnectionUpdateRequest } from "./connection-update.dto";

export const connectionRoutes = hono()
  .get(
    "/",
    describeRoute({
      operationId: "connectionList",
      summary:
        "List connections: the organization access to GitHub, GitLab and Jira sites, without their secrets. At most one GitHub and one GitLab connection, and one Jira connection per site",
    }),
    validator("query", ConnectionListRequest),
    async (c) => {
      const page = await c.var.container.connectionListOperation.execute(
        c.req.valid("query")
      );

      return c.json(page);
    }
  )
  .get(
    "/:connectionId",
    describeRoute({
      operationId: "connectionInfo",
      summary: "Read a connection, without its secrets",
    }),
    validator("param", ConnectionInfoParams),
    async (c) => {
      const connection = await c.var.container.connectionInfoOperation.execute(
        c.req.valid("param")
      );

      return c.json(connection);
    }
  )
  .patch(
    "/:connectionId",
    describeRoute({
      operationId: "connectionUpdate",
      summary: "Update fields of a connection, such as replacing a secret",
    }),
    validator("param", ConnectionInfoParams),
    validator("json", ConnectionUpdateRequest),
    async (c) => {
      const connection =
        await c.var.container.connectionUpdateOperation.execute(
          c.req.valid("param"),
          c.req.valid("json")
        );

      return c.json(connection);
    }
  )
  .delete(
    "/:connectionId",
    describeRoute({
      operationId: "connectionDelete",
      summary:
        "Delete a connection: Yapir stops receiving its events and offering its capabilities. The projects that link a Jira connection lose the link",
    }),
    validator("param", ConnectionInfoParams),
    async (c) => {
      await c.var.container.connectionDeleteOperation.execute(
        c.req.valid("param")
      );

      return c.body(null, 204);
    }
  )
  .post(
    "/gitlab/sync",
    describeRoute({
      operationId: "gitlabSync",
      summary:
        "Install Yapir's webhook on the GitLab projects its bot maintains, and import them",
    }),
    async (c) => {
      await c.var.container.gitlabSyncOperation.execute();

      return c.body(null, 204);
    }
  )
  .post(
    "/",
    describeRoute({
      operationId: "connectionCreate",
      summary:
        "Connect GitHub, GitLab or a Jira site, with the fields of its type. One GitHub and one GitLab connection, and one Jira connection per site. A project then links its Jira site with project update",
    }),
    validator("json", ConnectionCreateRequest),
    async (c) => {
      const connection =
        await c.var.container.connectionCreateOperation.execute(
          c.req.valid("json")
        );

      return c.json(connection, 201);
    }
  );
