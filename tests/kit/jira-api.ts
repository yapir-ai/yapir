import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";

import { z } from "zod";

const RequestsSchema = z.array(
  z.object({
    method: z.string(),
    path: z.string(),
    authorization: z.string(),
    body: z.json().nullable(),
  })
);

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

export const jiraApiUpdatedIssue = {
  ...jiraApiIssue,
  fields: {
    ...jiraApiIssue.fields,
    summary: "Fix the sign-in page",
    description: "The sign-in page shows no error",
    labels: ["login"],
    priority: { name: "High" },
    updated: "2026-08-31T10:00:00.000+0000",
  },
};

export const jiraApiYapir = {
  accountId: "yapir-account",
  displayName: "Yapir",
};

const human = { accountId: "human-account", displayName: "Uma Human" };

const changedFields = [
  {
    field: "assignee",
    from: null,
    fromString: null,
    to: jiraApiYapir.accountId,
    toString: jiraApiYapir.displayName,
  },
  {
    field: "summary",
    from: null,
    fromString: jiraApiIssue.fields.summary,
    to: null,
    toString: jiraApiUpdatedIssue.fields.summary,
  },
  {
    field: "description",
    from: null,
    fromString: null,
    to: null,
    toString: jiraApiUpdatedIssue.fields.description,
  },
  {
    field: "labels",
    from: null,
    fromString: "",
    to: null,
    toString: "login",
  },
  {
    field: "priority",
    from: "3",
    fromString: "Medium",
    to: "2",
    toString: "High",
  },
  {
    field: "status",
    from: "10000",
    fromString: "To Do",
    to: "10001",
    toString: "In Progress",
  },
];

export const jiraApiChangelogEntryId = "10101";

const changelog = {
  total: 4,
  values: [
    { id: "10100", author: jiraApiYapir, items: changedFields },
    { id: jiraApiChangelogEntryId, author: jiraApiYapir, items: changedFields },
    { id: "10102", author: human, items: changedFields },
    {
      id: "10103",
      author: jiraApiYapir,
      items: [
        {
          field: "assignee",
          from: null,
          fromString: null,
          to: "other-account",
          toString: "Other",
        },
        {
          field: "status",
          from: "10001",
          fromString: "In Progress",
          to: "10002",
          toString: "Done",
        },
      ],
    },
  ],
};

const transitions = {
  transitions: [
    {
      id: "11",
      name: "Start progress",
      to: { id: "10001", name: "In Progress" },
      hasScreen: false,
    },
    {
      id: "31",
      name: "Finish",
      to: { id: "10002", name: "Done" },
      hasScreen: false,
    },
  ],
};

function answer(method: string, pathname: string, isEdited: boolean) {
  if (pathname.endsWith("/myself")) {
    return jiraApiYapir;
  }

  if (pathname.endsWith("/changelog")) {
    return changelog;
  }

  if (pathname.endsWith("/transitions")) {
    return method === "GET" ? transitions : null;
  }

  if (method === "PUT") {
    return null;
  }

  if (method === "POST" && pathname.endsWith("/issue")) {
    return {
      id: jiraApiIssue.id,
      key: jiraApiIssue.key,
      self: `https://tima.atlassian.net/rest/api/2/issue/${jiraApiIssue.id}`,
    };
  }

  return isEdited ? jiraApiUpdatedIssue : jiraApiIssue;
}

export async function startJiraApi() {
  let requests: z.infer<typeof RequestsSchema> = [];

  async function serve(request: IncomingMessage, response: ServerResponse) {
    response.setHeader("content-type", "application/json");
    const { pathname } = new URL(request.url!, origin);

    if (pathname === "/requests") {
      response.end(JSON.stringify(requests));

      if (request.method === "DELETE") {
        requests = [];
      }

      return;
    }

    const method = request.method!;
    const body = await text(request);

    requests.push({
      method,
      path: pathname,
      authorization: request.headers.authorization ?? "",
      body: body ? z.json().parse(JSON.parse(body)) : null,
    });

    const isEdited = requests.some(
      (sent) => sent.method === "PUT" && sent.path === pathname
    );

    const result = answer(method, pathname, isEdited);

    if (result === null) {
      response.statusCode = 204;
      response.end();

      return;
    }

    response.end(JSON.stringify(result));
  }

  const server = createServer((request, response) => {
    void serve(request, response);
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
    requests: async () =>
      RequestsSchema.parse(await (await fetch(`${url}/requests`)).json()),
    reset: async () => await fetch(`${url}/requests`, { method: "DELETE" }),
  };
}
