import { effectRow } from "@test/kit/factories/effect";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { taskAssociationRow } from "@test/kit/factories/task-association";
import { jiraApiIssue, jiraApiYapir } from "@test/kit/jira-api";
import { jiraApiPath } from "@test/kit/jira-issue-task";
import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

test("an agent creates an issue, which its task keeps and can then act on", async ({
  insert,
  db,
  clock,
  mcp,
  jiraApi,
}) => {
  const connection = await insert(jiraConnectionRow);

  const { agent, automation, task, execution } = await insertRunningExecution(
    insert,
    {
      capabilities: [
        { name: "jira.issues.create", unscoped: false },
        { name: "jira.issues.assign", unscoped: false },
      ],
      project: { jiraConnectionId: connection.id },
    }
  );

  expect(
    await mcp.call(executionToken, "jira_issue_create", {
      projectKey: "KAN",
      issueType: "Task",
      summary: "Fix the login page",
      description: "The login page shows a blank screen",
      labels: ["login"],
      priority: "Medium",
    })
  ).toEqual(jiraApiIssue);

  const requests = await jiraApi.requests();

  expect(requests.find(({ method }) => method === "POST")).toEqual({
    method: "POST",
    path: `${jiraApiPath}/issue`,
    authorization: "Bearer jira-api-token",
    body: {
      fields: {
        project: { key: "KAN" },
        issuetype: { name: "Task" },
        summary: "Fix the login page",
        description: "The login page shows a blank screen",
        labels: ["login"],
        priority: { name: "Medium" },
      },
    },
  });

  const created = {
    integration: "jira",
    host: "tima.atlassian.net",
    kind: "issue",
    externalId: jiraApiIssue.id,
    presentation: {
      label: "KAN-1",
      title: "Fix the login page",
      url: "https://tima.atlassian.net/browse/KAN-1",
    },
    createdAt: clock.now,
  };

  expect(await db.query.effectTable.findMany()).toEqual([
    effectRow({
      automationId: automation.id,
      taskId: task.id,
      agentId: agent.id,
      agentName: agent.name,
      executionId: execution.id,
      ...created,
    }),
  ]);

  expect(await db.query.taskAssociationTable.findMany()).toEqual([
    taskAssociationRow({
      automationId: automation.id,
      taskId: task.id,
      ...created,
    }),
  ]);

  expect(
    await mcp.call(executionToken, "jira_issue_assign", {
      issueIdOrKey: jiraApiIssue.key,
    })
  ).toEqual({ key: jiraApiIssue.key, accountId: jiraApiYapir.accountId });
});
