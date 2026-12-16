import { jiraConnectionRow } from "./factories/jira-connection";
import { taskAssociationRow } from "./factories/task-association";
import type { inserter } from "./insert";
import { jiraApiIssue } from "./jira-api";
import { insertRunningExecution } from "./running-execution";

export const jiraApiPath = "/ex/jira/cloud-tima/rest/api/2";

export async function insertJiraIssueTask(
  insert: ReturnType<typeof inserter>,
  capability: string
) {
  const connection = await insert(jiraConnectionRow);

  const running = await insertRunningExecution(insert, {
    capabilities: [{ name: capability, unscoped: false }],
    project: { jiraConnectionId: connection.id },
  });

  await insert(taskAssociationRow, {
    automationId: running.automation.id,
    taskId: running.task.id,
    integration: "jira",
    host: "tima.atlassian.net",
    kind: "issue",
    externalId: jiraApiIssue.id,
    presentation: { label: jiraApiIssue.key },
  });

  return running;
}
