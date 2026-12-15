import { hono } from "@server/lib/hono/hono.factory";

export const jiraWebhookRoutes = hono().post("/jira", async (c) => {
  await c.var.container.jiraWebhookDispatch.execute({
    // Stable across retries.
    id: c.req.header("x-atlassian-webhook-identifier") ?? "",
    signature: c.req.header("x-hub-signature") ?? "",
    body: await c.req.text(),
  });

  return c.body(null, 204);
});
