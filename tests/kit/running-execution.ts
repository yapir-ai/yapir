import type {
  AgentSelect,
  AutomationSelect,
  ModelProviderSelect,
  ProjectSelect,
} from "@server/lib/db/schema";
import { hashSecret } from "@server/lib/executions/execution-secret";

import { agentRow } from "./factories/agent";
import { automationRow } from "./factories/automation";
import { executionRow } from "./factories/execution";
import { modelProviderRow } from "./factories/model-provider";
import { projectRow } from "./factories/project";
import { taskRow } from "./factories/task";
import type { inserter } from "./insert";

export const executionToken = "execution-token";

// An execution in progress, of the agent of an automation, with the token its agent holds.
export async function insertRunningExecution(
  insert: ReturnType<typeof inserter>,
  {
    capabilities,
    modelProvider: modelProviderOverride,
    agent: agentOverride,
    project: projectOverride,
  }: Pick<AutomationSelect, "capabilities"> & {
    modelProvider?: Partial<ModelProviderSelect>;
    agent?: Partial<AgentSelect>;
    project?: Partial<ProjectSelect>;
  }
) {
  const modelProvider = await insert(modelProviderRow, modelProviderOverride);

  const agent = await insert(agentRow, {
    modelProviderId: modelProvider.id,
    ...agentOverride,
  });

  const project = await insert(projectRow, projectOverride);

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
    capabilities,
  });

  const task = await insert(taskRow, {
    automationId: automation.id,
    state: "running",
  });

  const execution = await insert(executionRow, {
    taskId: task.id,
    outcome: null,
    tokenHash: hashSecret(executionToken),
    endedAt: null,
    modelProviderId: modelProvider.id,
  });

  return { modelProvider, agent, project, automation, task, execution };
}
