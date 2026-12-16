import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { jiraApiIssue } from "@test/kit/jira-api";
import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

const capabilities = [{ name: "jira.issues.read", unscoped: true }];

const itewa = {
  id: "01960000-0000-7000-8000-000000000812",
  settings: { url: "https://itewa.atlassian.net", cloudId: "cloud-itewa" },
  secrets: JSON.stringify({
    apiToken: "itewa-api-token",
    webhookSecret: "itewa-webhook-secret",
  }),
};

test("an execution reads an issue of the Jira site of its project, with the token of that site", async ({
  insert,
  mcp,
  jiraApi,
}) => {
  const [tima] = await insert(jiraConnectionRow, [{}, itewa]);

  await insertRunningExecution(insert, {
    capabilities,
    project: { jiraConnectionId: tima.id },
  });

  expect(
    await mcp.call(executionToken, "jira_issue_get", { issueIdOrKey: "KAN-1" })
  ).toEqual(jiraApiIssue);

  expect(await jiraApi.requests()).toEqual([
    {
      method: "GET",
      path: "/ex/jira/cloud-tima/rest/api/2/issue/KAN-1",
      authorization: "Bearer jira-api-token",
      body: null,
    },
  ]);
});

test("an execution of a project that links no Jira site reaches no Jira site", async ({
  insert,
  mcp,
  jiraApi,
}) => {
  await insert(jiraConnectionRow, [{}, itewa]);
  await insertRunningExecution(insert, { capabilities });

  await expect(
    mcp.call(executionToken, "jira_issue_get", { issueIdOrKey: "KAN-1" })
  ).rejects.toThrow(
    "The project of the current Task links no Jira site: a Project Admin links one in the project settings"
  );

  expect(await jiraApi.requests()).toEqual([]);
});
