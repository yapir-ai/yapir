import { effectRow } from "@test/kit/factories/effect";
import { jiraApiChangelogEntryId, jiraApiIssue } from "@test/kit/jira-api";
import { insertJiraIssueTask, jiraApiPath } from "@test/kit/jira-issue-task";
import { executionToken } from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

const capability = "jira.issues.transition";

test("an agent changes the status of the issue of its task, and the change is recorded as its effect", async ({
  insert,
  db,
  clock,
  mcp,
  jiraApi,
}) => {
  const { agent, automation, task, execution } = await insertJiraIssueTask(
    insert,
    capability
  );

  expect(
    await mcp.call(executionToken, "jira_issue_transition", {
      issueIdOrKey: jiraApiIssue.key,
      status: "In Progress",
    })
  ).toEqual({ key: jiraApiIssue.key, status: "In Progress" });

  const requests = await jiraApi.requests();

  expect(requests.find(({ method }) => method === "POST")).toEqual({
    method: "POST",
    path: `${jiraApiPath}/issue/${jiraApiIssue.id}/transitions`,
    authorization: "Bearer jira-api-token",
    body: { transition: { id: "11" } },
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
        title: "Fix the login page",
        url: "https://tima.atlassian.net/browse/KAN-1",
      },
    }),
  ]);
});

test("an agent that asks for a status the issue cannot reach learns the reachable ones, and nothing changes", async ({
  insert,
  db,
  mcp,
  jiraApi,
}) => {
  await insertJiraIssueTask(insert, capability);

  await expect(
    mcp.call(executionToken, "jira_issue_transition", {
      issueIdOrKey: jiraApiIssue.key,
      status: "Closed",
    })
  ).rejects.toThrow(
    'KAN-1 cannot reach "Closed". Its reachable statuses are: In Progress, Done'
  );

  const requests = await jiraApi.requests();

  expect(requests.filter(({ method }) => method !== "GET")).toEqual([]);
  expect(await db.query.effectTable.findMany()).toEqual([]);
});
