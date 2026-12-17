import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { executionRow } from "@test/kit/factories/execution";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { taskRow } from "@test/kit/factories/task";
import { taskAssociationRow } from "@test/kit/factories/task-association";
import { taskEventRow } from "@test/kit/factories/task-event";
import { commentCreatedPayload } from "@test/kit/payloads/jira/comment";
import { expect, test } from "@test/kit/test";

test("a task shows its events after the deletion of their connection", async ({
  page,
  insert,
}) => {
  const project = await insert(projectRow);
  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
  });

  const task = await insert(taskRow, { automationId: automation.id });

  await insert(taskAssociationRow, {
    automationId: automation.id,
    taskId: task.id,
  });

  const execution = await insert(executionRow, { taskId: task.id });

  await insert(taskEventRow, {
    taskId: task.id,
    eventId: "jira:example.atlassian.net:delivery-1",
    notification: {
      type: "jira.comment_created",
      data: commentCreatedPayload(),
      author: null,
    },
    state: "acknowledged",
    executionId: execution.id,
  });

  await page.goto(`/projects/${project.id}/tasks/${task.id}`);

  await expect(page.getByRole("list", { name: "Executions" }).getByRole("list"))
    .toMatchAriaSnapshot(`
    - listitem:
      - paragraph:
        - link "comment_created":
          - /url: https://example.atlassian.net/browse/KAN-3?focusedCommentId=10005
        - text: by Mia Krystof ·
        - link "KAN-3 · Fix the login page":
          - /url: https://example.atlassian.net/browse/KAN-3
        - text: · Acknowledged
      - blockquote: The blank screen comes from the new router.
  `);
});
