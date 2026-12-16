import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { effectRow } from "@test/kit/factories/effect";
import { executionRow } from "@test/kit/factories/execution";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { taskRow } from "@test/kit/factories/task";
import type { inserter } from "@test/kit/insert";
import { issue, issueCreatedPayload } from "@test/kit/payloads/jira/issue";
import { expect, test } from "@test/kit/test";

async function insertSites(insert: ReturnType<typeof inserter>) {
  const [tima, itewa] = await insert(jiraConnectionRow, [
    {},
    {
      id: "01960000-0000-7000-8000-000000000812",
      settings: { url: "https://itewa.atlassian.net", cloudId: "cloud-itewa" },
      secrets: JSON.stringify({
        apiToken: "itewa-api-token",
        webhookSecret: "itewa-webhook-secret",
      }),
    },
  ]);

  const [timaProject, itewaProject] = await insert(projectRow, [
    { name: "tima", jiraConnectionId: tima.id },
    {
      id: "01960000-0000-7000-8000-000000000502",
      name: "itewa",
      jiraConnectionId: itewa.id,
    },
  ]);

  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });
  const triggers = [{ type: "jira.issue_created", expression: "true" }];

  const [timaAutomation] = await insert(automationRow, [
    { agentId: agent.id, projectId: timaProject.id, triggers },
    {
      id: "01960000-0000-7000-8000-000000000402",
      agentId: agent.id,
      projectId: itewaProject.id,
      triggers,
    },
  ]);

  return { tima, itewa, agent, timaAutomation };
}

const createdAt = (url: string) =>
  issueCreatedPayload({
    issue: { ...issue, self: `${url}/rest/api/2/issue/${issue.id}` },
  });

test("an issue created on a Jira site starts only the automations of the projects that link the site", async ({
  db,
  insert,
  clock,
  jira,
}) => {
  const { tima, timaAutomation } = await insertSites(insert);

  const response = await jira.send(
    tima,
    createdAt(tima.settings.url),
    "delivery-1"
  );

  expect(response.status()).toBe(204);

  const [task] = await db.query.taskTable.findMany();

  expect(await db.query.taskTable.findMany()).toEqual([
    {
      id: task!.id,
      automationId: timaAutomation.id,
      state: "queued",
      consecutiveFailures: 0,
      createdAt: clock.now,
      stateChangedAt: clock.now,
    },
  ]);

  expect(await db.query.taskAssociationTable.findMany()).toEqual([
    {
      automationId: timaAutomation.id,
      taskId: task!.id,
      integration: "jira",
      host: "tima.atlassian.net",
      kind: "issue",
      externalId: issue.id,
      presentation: {
        label: issue.key,
        title: issue.fields.summary,
        url: `https://tima.atlassian.net/browse/${issue.key}`,
      },
      createdAt: clock.now,
    },
  ]);
});

test("an issue that an agent of an automation created starts no task for this automation", async ({
  db,
  insert,
  jira,
}) => {
  const { tima, agent, timaAutomation } = await insertSites(insert);

  const task = await insert(taskRow, { automationId: timaAutomation.id });

  const execution = await insert(executionRow, { taskId: task.id });

  await insert(effectRow, {
    automationId: timaAutomation.id,
    taskId: task.id,
    agentId: agent.id,
    executionId: execution.id,
    integration: "jira",
    host: "tima.atlassian.net",
    externalId: issue.id,
  });

  const response = await jira.send(
    tima,
    createdAt(tima.settings.url),
    "delivery-1"
  );

  expect(response.status()).toBe(204);
  expect(await db.query.taskTable.findMany()).toEqual([task]);
});

for (const { name, signedBy, site } of [
  {
    name: "a delivery of a site signed with the secret of another site",
    signedBy: "itewa",
    site: "https://tima.atlassian.net",
  },
  {
    name: "a delivery of a site with no connection",
    signedBy: "tima",
    site: "https://other.atlassian.net",
  },
] as const) {
  test(`${name} is refused and starts no task`, async ({
    db,
    insert,
    jira,
  }) => {
    const connections = await insertSites(insert);

    const response = await jira.send(
      connections[signedBy],
      createdAt(site),
      "delivery-1"
    );

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({
      title: "WEBHOOK_SIGNATURE_INVALID",
      status: 401,
      detail: "This webhook delivery has no valid signature",
    });
    expect(await db.query.taskTable.findMany()).toEqual([]);
  });
}
