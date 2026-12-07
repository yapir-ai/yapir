import type {
  ResourceActivitySelect,
  ResourceSelect,
  effectTable,
  taskAssociationTable,
} from "@server/lib/db/schema";
import { PaginationRequest } from "@server/lib/pagination/pagination.dto";
import { z } from "zod";

export const WorkItemListRequest = PaginationRequest.extend({
  projectId: z.uuid().describe("The project whose work items to list"),
});

export type WorkItemListRequestDto = z.infer<typeof WorkItemListRequest>;

export type WorkResourceRow = ResourceSelect & {
  activities: ResourceActivitySelect[];
  associations: Pick<typeof taskAssociationTable.$inferSelect, "taskId">[];
  effect: typeof effectTable.$inferSelect | null;
};

export interface WorkItemGroup {
  root: WorkResourceRow;
  changeRequests: WorkResourceRow[];
  updatedAt: Date;
}

type Activity = Pick<ResourceActivitySelect, "type" | "actor" | "at">;

export function toResponseDto({
  root,
  changeRequests,
  updatedAt,
}: WorkItemGroup) {
  const taskIds = [root, ...changeRequests].flatMap(
    ({ effect, associations }) => [
      ...(effect ? [effect.taskId] : []),
      ...associations.map(({ taskId }) => taskId),
    ]
  );

  return {
    id: root.id,
    root: toWorkResource(root),
    changeRequests: changeRequests.map(toWorkResource),
    updatedAt: updatedAt.toISOString(),
    taskIds: [...new Set(taskIds)],
  };
}

function toWorkResource(resource: WorkResourceRow) {
  const { label, title, url } = resource.presentation;

  return {
    id: resource.id,
    type: resource.type,
    state: resource.state,
    repositoryId: resource.repositoryId,
    label,
    title,
    url,
    updatedAt: resource.updatedAt.toISOString(),
    activities: activitiesOf(resource).map(({ type, actor, at }) => ({
      type,
      actor,
      at: at.toISOString(),
    })),
  };
}

function activitiesOf({ activities, effect }: WorkResourceRow) {
  if (!effect) {
    return activities;
  }

  const opened: Activity = {
    type: "opened",
    actor: { name: effect.agentName, agentId: effect.agentId },
    at: effect.createdAt,
  };

  return [
    opened,
    ...activities.filter(({ type }) => type !== "opened"),
  ].toSorted((a, b) => a.at.getTime() - b.at.getTime());
}
