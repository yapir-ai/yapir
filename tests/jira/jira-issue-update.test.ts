import { effectRow } from "@test/kit/factories/effect";
import {
  jiraApiChangelogEntryId,
  jiraApiIssue,
  jiraApiUpdatedIssue,
} from "@test/kit/jira-api";
import { insertJiraIssueTask, jiraApiPath } from "@test/kit/jira-issue-task";
import { executionToken } from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

test("an agent edits the issue of its task, the change is recorded as its effect, and the task takes the new title", async ({
  insert,
  db,
  clock,
  mcp,
  jiraApi,
}) => {
  const { agent, automation, task, execution } = await insertJiraIssueTask(
    insert,
    "jira.issues.update"
  );

  expect(
    await mcp.call(executionToken, "jira_issue_update", {
      issueIdOrKey: jiraApiIssue.key,
      summary: "Fix the sign-in page",
      description: "The sign-in page shows no error",
      labels: ["login"],
      priority: "High",
    })
  ).toEqual(jiraApiUpdatedIssue);

  const requests = await jiraApi.requests();

  expect(requests.find(({ method }) => method === "PUT")).toEqual({
    method: "PUT",
    path: `${jiraApiPath}/issue/${jiraApiIssue.id}`,
    authorization: "Bearer jira-api-token",
    body: {
      fields: {
        summary: "Fix the sign-in page",
        description: "The sign-in page shows no error",
        labels: ["login"],
        priority: { name: "High" },
      },
    },
  });

  expect(await db.query.effectTable.findMany()).toEqual([
    effectRow({
      automationId: automation.id,
      taskId: task.id,
      agentId: agent.id,
      agentName: agent.name,
      executionId: execution.id,
      integration: "jira",
      host: "tima.atlassian.net",
      kind: "changelog",
      externalId: jiraApiChangelogEntryId,
      createdAt: clock.now,
      presentation: {
        label: "KAN-1",
        title: "Fix the sign-in page",
        url: "https://tima.atlassian.net/browse/KAN-1",
      },
    }),
  ]);

  expect(
    await db.query.taskAssociationTable.findMany({
      columns: { externalId: true, presentation: true },
    })
  ).toEqual([
    {
      externalId: jiraApiIssue.id,
      presentation: {
        label: "KAN-1",
        title: "Fix the sign-in page",
        url: "https://tima.atlassian.net/browse/KAN-1",
      },
    },
  ]);
});
