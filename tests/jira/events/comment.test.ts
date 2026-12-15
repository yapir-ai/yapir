import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { commentCreatedPayload } from "@test/kit/payloads/jira/comment";
import { expect, test } from "@test/kit/test";

test("a comment on a Jira site shows in the task timeline with links to that site", async ({
  page,
  db,
  insert,
  jira,
}) => {
  const tima = await insert(jiraConnectionRow);
  const project = await insert(projectRow, { jiraConnectionId: tima.id });
  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
    triggers: [{ type: "jira.comment_created", expression: "true" }],
  });

  const { issue, comment } = commentCreatedPayload();

  const sent = commentCreatedPayload({
    issue: {
      ...issue,
      self: `${tima.settings.url}/rest/api/2/issue/${issue.id}`,
    },
  });

  expect((await jira.send(tima, sent, "delivery-1")).status()).toBe(204);

  const [task] = await db.query.taskTable.findMany();
  const response = await page.request.get(`/api/events?taskId=${task!.id}`);

  expect(await response.json()).toEqual({
    items: [
      expect.objectContaining({
        type: "jira.comment_created",
        presentation: {
          actor: {
            name: comment.author.displayName,
            avatarUrl: comment.author.avatarUrls["48x48"],
          },
          resource: {
            label: issue.key,
            title: issue.fields.summary,
            url: `https://tima.atlassian.net/browse/${issue.key}`,
          },
          excerpt: comment.body,
          url: `https://tima.atlassian.net/browse/${issue.key}?focusedCommentId=${comment.id}`,
        },
      }),
    ],
  });
});
