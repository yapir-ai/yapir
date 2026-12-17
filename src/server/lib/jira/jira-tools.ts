import type { EffectService } from "@server/lib/effects/effect.service";
import { badRequest } from "@server/lib/errors/error.factory";
import type {
  AssociationScope,
  TaskService,
} from "@server/lib/tasks/task.service";
import { tool } from "@server/lib/tools/capability-definition";
import type { ToolCallContext } from "@server/lib/tools/capability-definition";
import { z } from "zod";

import {
  jiraChangelogItemSchema,
  jiraCommentSchema,
  jiraIssueDetailsSchema,
  jiraUserSchema,
} from "./jira-event";
import type { JiraSites } from "./jira-sites";
import type { JiraService } from "./jira.service";

const issueSchema = jiraIssueDetailsSchema.extend({
  fields: jiraIssueDetailsSchema.shape.fields.extend({
    created: z.string(),
    updated: z.string(),
  }),
});

const changelogPageSchema = z
  .object({
    total: z.number(),
    values: z.array(
      z.object({
        id: z.string(),
        author: jiraUserSchema.pick({ accountId: true }),
        items: z.array(jiraChangelogItemSchema),
      })
    ),
  })
  .transform(({ total, values }) => ({ total, items: values }));

const issueIdOrKey = z
  .string()
  .min(1)
  .describe("An issue ID or key, such as KAN-12");

const transitionsSchema = z.object({
  transitions: z.array(
    z.object({
      id: z.string(),
      to: z.object({ id: z.string(), name: z.string() }),
    })
  ),
});

const defaultAssignee = "-1";

const fields = Object.keys(issueSchema.shape.fields.shape).join(",");

const editableFields = {
  description: z
    .string()
    .optional()
    .describe("The description, in Jira wiki markup"),
  labels: z.array(z.string()).optional(),
  priority: z
    .string()
    .min(1)
    .optional()
    .describe("The name of the priority, such as High"),
};

function issueFields<T extends { priority?: string }>({
  priority,
  ...input
}: T) {
  return { ...input, ...(priority && { priority: { name: priority } }) };
}

async function getIssue(service: JiraService, idOrKey: string) {
  return await service.request(
    `/issue/${encodeURIComponent(idOrKey)}?fields=${fields}`,
    issueSchema
  );
}

export function jiraTools({
  sites,
  taskService,
  effectService,
}: {
  sites: JiraSites;
  taskService: TaskService;
  effectService: EffectService;
}) {
  async function requireIssue(
    { task, project, unscoped }: ToolCallContext,
    key: string,
    scope: AssociationScope
  ) {
    const { site, service } = sites.requireProject(project);

    const issue = await getIssue(service, key);

    if (!unscoped) {
      await taskService.requireAssociation(
        task,
        site.reference("issue", issue.id),
        scope
      );
    }

    return { issue, site, service };
  }

  async function changeIssue(
    { issue, site, service }: Awaited<ReturnType<typeof requireIssue>>,
    { path = "", ...write }: { path?: string; method: string; body: unknown },
    isChange: (item: z.infer<typeof jiraChangelogItemSchema>) => boolean,
    context: ToolCallContext
  ) {
    const yapir = await service.myself();
    await service.request(`/issue/${issue.id}${path}`, z.null(), write);

    const changelog = await service.list(
      `/issue/${issue.id}/changelog`,
      changelogPageSchema
    );

    const change = changelog.findLast(
      ({ author, items }) =>
        author.accountId === yapir.accountId && items.some(isChange)
    );

    const presentation = site.issuePresentation(issue);

    if (change) {
      await effectService.record(
        site.reference("changelog", change.id),
        presentation,
        context
      );
    }

    await taskService.rememberPresentations(context.task.id, [
      { reference: site.reference("issue", issue.id), presentation },
    ]);
  }

  const issueGet = tool({
    name: "jira_issue_get",
    description:
      "Get an issue, as Jira's GET /rest/api/2/issue/{issueIdOrKey}.",
    inputSchema: z.object({ issueIdOrKey }),
    execute: async ({ issueIdOrKey: key }, context) =>
      (await requireIssue(context, key, "automation")).issue,
  });

  const searchJql = tool({
    name: "jira_search_jql",
    description:
      "Search issues with a bounded JQL query, as Jira's GET /rest/api/2/search/jql. Follow nextPageToken to the next page.",
    inputSchema: z.object({
      jql: z.string().min(1),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextPageToken: z.string().optional(),
    }),
    async execute(
      { jql, maxResults, nextPageToken },
      { task, project, unscoped }
    ) {
      const { site, service } = sites.requireProject(project);

      const query = new URLSearchParams({
        jql,
        fields,
        ...(maxResults && { maxResults: String(maxResults) }),
        ...(nextPageToken && { nextPageToken }),
      });

      const page = await service.request(
        `/search/jql?${query.toString()}`,
        z.object({
          issues: z.array(issueSchema),
          nextPageToken: z.string().optional(),
        })
      );

      if (unscoped) {
        return page;
      }

      const associated = await taskService.associatedExternalIds(
        task,
        site.reference("issue", "")
      );

      return {
        issues: page.issues.filter(({ id }) => associated.has(id)),
        nextPageToken: page.nextPageToken,
      };
    },
  });

  const issueCreate = tool({
    name: "jira_issue_create",
    description:
      "Create an issue, as Jira's POST /rest/api/2/issue. The issue becomes associated with this task.",
    inputSchema: z.object({
      projectKey: z
        .string()
        .min(1)
        .describe("The key of the Jira project, such as KAN"),
      issueType: z
        .string()
        .min(1)
        .describe("The name of the issue type, such as Task"),
      summary: z.string().min(1),
      ...editableFields,
    }),
    async execute({ projectKey, issueType, ...input }, context) {
      const { site, service } = sites.requireProject(context.project);

      const { id, key } = await service.request(
        "/issue",
        z.object({ id: z.string(), key: z.string() }),
        {
          method: "POST",
          body: {
            fields: {
              project: { key: projectKey },
              issuetype: { name: issueType },
              ...issueFields(input),
            },
          },
        }
      );

      const resource = site.reference("issue", id);
      const presentation = site.issuePresentation({ key, fields: input });
      await taskService.associate(context.task, resource, presentation);
      await effectService.record(resource, presentation, context);

      return await getIssue(service, id);
    },
  });

  const issueCommentsList = tool({
    name: "jira_issue_comments_list",
    description:
      "List the comments of an issue, as Jira's GET /rest/api/2/issue/{issueIdOrKey}/comment.",
    inputSchema: z.object({
      issueIdOrKey,
      startAt: z.number().int().nonnegative().optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      orderBy: z.enum(["created", "-created"]).optional(),
    }),
    async execute({ issueIdOrKey: key, ...page }, context) {
      const { issue, service } = await requireIssue(context, key, "automation");

      const query = new URLSearchParams(
        Object.fromEntries(
          Object.entries(page).map(([name, value]) => [name, String(value)])
        )
      );

      return await service.request(
        `/issue/${issue.id}/comment?${query.toString()}`,
        z.object({
          startAt: z.number(),
          total: z.number(),
          comments: z.array(jiraCommentSchema),
        })
      );
    },
  });

  const issueCommentAdd = tool({
    name: "jira_issue_comment_add",
    description:
      "Comment on an issue, in Jira wiki markup, as Jira's POST /rest/api/2/issue/{issueIdOrKey}/comment.",
    inputSchema: z.object({ issueIdOrKey, body: z.string().min(1) }),
    async execute({ issueIdOrKey: key, body }, context) {
      const { issue, site, service } = await requireIssue(context, key, "task");

      const comment = await service.request(
        `/issue/${issue.id}/comment`,
        jiraCommentSchema,
        {
          method: "POST",
          body: { body },
        }
      );

      await effectService.record(
        site.reference("comment", comment.id),
        {
          ...site.issuePresentation(issue),
          url: site.commentUrl(issue.key, comment.id),
        },
        context
      );

      return comment;
    },
  });

  const issueAssign = tool({
    name: "jira_issue_assign",
    description:
      "Assign an issue, to Yapir's Jira account by default, as Jira's PUT /rest/api/2/issue/{issueIdOrKey}/assignee.",
    inputSchema: z.object({
      issueIdOrKey,
      accountId: z.string().min(1).optional(),
    }),
    async execute({ issueIdOrKey: key, accountId }, context) {
      const access = await requireIssue(context, key, "task");
      const { issue, service } = access;

      const assignee = accountId ?? (await service.myself()).accountId;

      await changeIssue(
        access,
        { path: "/assignee", method: "PUT", body: { accountId: assignee } },
        (item) =>
          item.field === "assignee" &&
          (assignee === defaultAssignee || item.to === assignee),
        context
      );

      const updated = await getIssue(service, issue.id);

      return {
        key: updated.key,
        accountId: updated.fields.assignee?.accountId ?? null,
      };
    },
  });

  const issueUpdate = tool({
    name: "jira_issue_update",
    description:
      "Edit an issue, as Jira's PUT /rest/api/2/issue/{issueIdOrKey}. Only the given fields change, and the labels replace the current ones.",
    inputSchema: z.object({
      issueIdOrKey,
      summary: z.string().min(1).optional(),
      ...editableFields,
    }),
    async execute({ issueIdOrKey: key, ...edited }, context) {
      const access = await requireIssue(context, key, "task");
      const { issue, service } = access;

      const changes = issueFields(edited);

      await changeIssue(
        {
          ...access,
          issue: { ...issue, fields: { ...issue.fields, ...changes } },
        },
        { method: "PUT", body: { fields: changes } },
        (item) => item.field in changes,
        context
      );

      return await getIssue(service, issue.id);
    },
  });

  const issueTransition = tool({
    name: "jira_issue_transition",
    description:
      "Change the status of an issue, as Jira's POST /rest/api/2/issue/{issueIdOrKey}/transitions. The status must be reachable from the current one.",
    inputSchema: z.object({
      issueIdOrKey,
      status: z
        .string()
        .min(1)
        .describe("The name of the status, such as In Progress"),
    }),
    async execute({ issueIdOrKey: key, status }, context) {
      const access = await requireIssue(context, key, "task");
      const { issue, service } = access;

      const { transitions } = await service.request(
        `/issue/${issue.id}/transitions`,
        transitionsSchema
      );

      const transition = transitions.find(({ to }) => to.name === status);

      if (!transition) {
        throw badRequest(
          "JIRA_STATUS_UNREACHABLE",
          `${issue.key} cannot reach "${status}". Its reachable statuses are: ${transitions.map(({ to }) => to.name).join(", ")}`
        );
      }

      await changeIssue(
        access,
        {
          path: "/transitions",
          method: "POST",
          body: { transition: { id: transition.id } },
        },
        (item) => item.field === "status" && item.to === transition.to.id,
        context
      );

      return { key: issue.key, status: transition.to.name };
    },
  });

  return {
    issueGet,
    searchJql,
    issueCreate,
    issueCommentsList,
    issueCommentAdd,
    issueAssign,
    issueUpdate,
    issueTransition,
  };
}
