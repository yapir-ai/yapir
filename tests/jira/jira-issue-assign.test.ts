import { effectRow } from "@test/kit/factories/effect";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import {
  jiraApiChangelogEntryId,
  jiraApiDefaultAssignee,
  jiraApiDefaultAssigneeEntryId,
  jiraApiIssue,
  jiraApiYapir,
} from "@test/kit/jira-api";
import { insertJiraIssueTask, jiraApiPath } from "@test/kit/jira-issue-task";
import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

const capability = "jira.issues.assign";

for (const { name, input, sent, assignee, entryId } of [
  {
    name: "Yapir's Jira account",
    input: {},
    sent: jiraApiYapir.accountId,
    assignee: jiraApiYapir,
    entryId: jiraApiChangelogEntryId,
  },
  {
    name: "the default assignee of the project",
    input: { accountId: "-1" },
    sent: "-1",
    assignee: jiraApiDefaultAssignee,
    entryId: jiraApiDefaultAssigneeEntryId,
  },
]) {
  test(`an agent assigns the issue of its task to ${name}, and the change is recorded as its effect`, async ({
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
      await mcp.call(executionToken, "jira_issue_assign", {
        issueIdOrKey: jiraApiIssue.key,
        ...input,
      })
    ).toEqual({ key: jiraApiIssue.key, accountId: assignee.accountId });

    const requests = await jiraApi.requests();

    expect(requests.find(({ method }) => method === "PUT")).toEqual({
      method: "PUT",
      path: `${jiraApiPath}/issue/${jiraApiIssue.id}/assignee`,
      authorization: "Bearer jira-api-token",
      body: { accountId: sent },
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
        externalId: entryId,
        createdAt: clock.now,
        presentation: {
          label: "KAN-1",
          title: "Fix the login page",
          url: "https://tima.atlassian.net/browse/KAN-1",
        },
      }),
    ]);
  });
}

test("an agent cannot change an issue outside its task, and no write reaches Jira", async ({
  insert,
  mcp,
  jiraApi,
}) => {
  const connection = await insert(jiraConnectionRow);

  await insertRunningExecution(insert, {
    capabilities: [{ name: capability, unscoped: false }],
    project: { jiraConnectionId: connection.id },
  });

  await expect(
    mcp.call(executionToken, "jira_issue_assign", {
      issueIdOrKey: jiraApiIssue.key,
    })
  ).rejects.toThrow(
    "This resource is not associated with the current Task or, for reads, with a Task of its Automation"
  );

  const requests = await jiraApi.requests();

  expect(requests.filter(({ method }) => method !== "GET")).toEqual([]);
});
