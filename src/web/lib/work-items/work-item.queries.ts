import { paginationMaxLimit } from "@server/lib/pagination/pagination.dto";
import { coalesce, eq, inArray } from "@tanstack/react-db";
import { runningNowQuery } from "@web/lib/activity/activity.queries";
import { agentsCollection } from "@web/lib/agents/agent.collection";
import { automationsCollection } from "@web/lib/automations/automation.collection";
import { query } from "@web/lib/db/query";
import { latestExecutionsCollection } from "@web/lib/executions/execution.collection";
import { tasksCollection } from "@web/lib/tasks/task.collection";

import { workItemsCollection } from "./work-item.collection";

export function workItemListQuery(projectId: string) {
  return query((q) =>
    q
      .from({ item: workItemsCollection(projectId) })
      .orderBy(({ item }) => item.updatedAt, "desc")
      .orderBy(({ item }) => item.id, "desc")
  );
}

export const runningTaskListQuery = (projectId: string) =>
  runningNowQuery(projectId, paginationMaxLimit);

export function blockedTaskListQuery(projectId: string) {
  return query((q) => {
    const tasks = q
      .from({ task: tasksCollection({ projectId, state: ["blocked"] }) })
      .orderBy(({ task }) => task.stateChangedAt, "desc")
      .orderBy(({ task }) => task.id, "desc")
      .limit(paginationMaxLimit);

    return q
      .from({ task: tasks })
      .leftJoin(
        { execution: latestExecutionsCollection },
        ({ task, execution }) => eq(task.id, execution.taskId)
      )
      .leftJoin(
        { automation: automationsCollection(projectId) },
        ({ task, automation }) => eq(task.automationId, automation.id)
      )
      .leftJoin(
        { agent: agentsCollection },
        ({ execution, automation, agent }) =>
          eq(coalesce(execution.agentId, automation.agentId), agent.id)
      )
      .orderBy(({ task }) => task.stateChangedAt, "desc")
      .orderBy(({ task }) => task.id, "desc");
  });
}

export function workItemTaskListQuery(projectId: string, taskIds: string[]) {
  return query((q) =>
    q
      .from({ task: tasksCollection({ projectId }) })
      .where(({ task }) => inArray(task.id, taskIds))
      .leftJoin(
        { execution: latestExecutionsCollection },
        ({ task, execution }) => eq(task.id, execution.taskId)
      )
      .leftJoin(
        { automation: automationsCollection(projectId) },
        ({ task, automation }) => eq(task.automationId, automation.id)
      )
      .leftJoin({ agent: agentsCollection }, ({ automation, agent }) =>
        eq(automation.agentId, agent.id)
      )
      .orderBy(({ task }) => task.createdAt)
  );
}
