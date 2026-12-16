import { hashSecret } from "@server/lib/executions/execution-secret";

import { agentRow } from "./factories/agent";
import { automationRow } from "./factories/automation";
import { executionRow } from "./factories/execution";
import { gitlabConnectionRow } from "./factories/gitlab-connection";
import { modelProviderRow } from "./factories/model-provider";
import { projectRow } from "./factories/project";
import { projectRepositoryRow } from "./factories/project-repository";
import { repositoryRow } from "./factories/repository";
import { resourceRow } from "./factories/resource";
import { taskRow } from "./factories/task";
import { taskAssociationRow } from "./factories/task-association";
import type { inserter } from "./insert";

const mergeRequest = {
  integration: "gitlab",
  host: "gitlab.com",
  kind: "merge_request",
  externalId: "1001#7",
  presentation: {
    label: "!7",
    title: "Add the report export",
    url: "https://gitlab.com/yapir/playground/-/merge_requests/7",
  },
};

// Two agents, each with a running execution whose task is associated with the same merge request.
export async function insertGitlabMergeRequestTasks(
  insert: ReturnType<typeof inserter>
) {
  const connection = await insert(gitlabConnectionRow);

  const repository = await insert(repositoryRow, {
    provider: "gitlab",
    host: "gitlab.com",
    path: "yapir/playground",
  });

  const project = await insert(projectRow);

  await insert(projectRepositoryRow, {
    projectId: project.id,
    repositoryId: repository.id,
  });

  const resource = await insert(resourceRow, {
    repositoryId: repository.id,
    ...mergeRequest,
  });

  const modelProvider = await insert(modelProviderRow);

  async function insertReviewer(name: string, digit: number) {
    const agent = await insert(agentRow, {
      id: `01960000-0000-7000-8000-00000000031${digit}`,
      name,
      modelProviderId: modelProvider.id,
    });

    const automation = await insert(automationRow, {
      id: `01960000-0000-7000-8000-00000000041${digit}`,
      agentId: agent.id,
      projectId: project.id,
      capabilities: [{ name: "gitlab.merge_requests.review", unscoped: false }],
    });

    const task = await insert(taskRow, {
      id: `01960000-0000-7000-8000-00000000061${digit}`,
      automationId: automation.id,
      state: "running",
    });

    const token = `execution-token-${digit}`;

    const execution = await insert(executionRow, {
      id: `01960000-0000-7000-8000-00000000071${digit}`,
      taskId: task.id,
      outcome: null,
      tokenHash: hashSecret(token),
      endedAt: null,
    });

    await insert(taskAssociationRow, {
      automationId: automation.id,
      taskId: task.id,
      ...mergeRequest,
    });

    return { agent, automation, task, execution, token };
  }

  return {
    connection,
    project,
    resource,
    reviewer: await insertReviewer("Reviewer", 1),
    securityReviewer: await insertReviewer("Security reviewer", 2),
  };
}
