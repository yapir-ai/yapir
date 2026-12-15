import { once } from "node:events";
import { createServer } from "node:http";

import { z } from "zod";

const RequestsSchema = z.array(
  z.object({ path: z.string(), authorization: z.string() })
);

// An issue, as Jira's GET /rest/api/2/issue/{issueIdOrKey} returns it.
export const jiraApiIssue = {
  id: "10001",
  key: "KAN-1",
  fields: {
    summary: "Fix the login page",
    project: { id: "10000", key: "KAN", name: "Kanban" },
    issuetype: { name: "Task" },
    status: { name: "To Do" },
    description: null,
    labels: [],
    assignee: null,
    reporter: null,
    priority: { name: "Medium" },
    created: "2026-08-31T09:00:00.000+0000",
    updated: "2026-08-31T09:00:00.000+0000",
  },
};

// The Atlassian API gateway: it answers each issue with the same issue.
export async function startJiraApi() {
  let requests: z.infer<typeof RequestsSchema> = [];

  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    const { pathname } = new URL(request.url!, origin);

    if (pathname === "/requests") {
      response.end(JSON.stringify(requests));

      if (request.method === "DELETE") {
        requests = [];
      }

      return;
    }

    requests.push({
      path: pathname,
      authorization: request.headers.authorization ?? "",
    });
    response.end(JSON.stringify(jiraApiIssue));
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = z.object({ port: z.number() }).parse(server.address());
  const origin = `http://127.0.0.1:${port}`;

  return {
    url: origin,
    close: async () => {
      server.close();
      await once(server, "close");
    },
  };
}

export function jiraApi(url: string) {
  return {
    // The path and the authorization header of each request since the start of the test.
    requests: async () =>
      RequestsSchema.parse(await (await fetch(`${url}/requests`)).json()),
    reset: async () => await fetch(`${url}/requests`, { method: "DELETE" }),
  };
}
