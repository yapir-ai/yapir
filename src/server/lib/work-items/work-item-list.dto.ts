import type {
  RepositorySelect,
  ResourceActivitySelect,
  ResourceSelect,
  effectTable,
  taskAssociationTable,
} from "@server/lib/db/schema";
import { PaginationRequest } from "@server/lib/pagination/pagination.dto";
import { toResponseDto as toRepositoryResponseDto } from "@server/lib/repositories/repository.dto";
import { z } from "zod";

export const WorkItemListRequest = PaginationRequest.extend({
  projectId: z.uuid().describe("The project whose work items to list"),
});

export type WorkItemListRequestDto = z.infer<typeof WorkItemListRequest>;

export type WorkActivity = Pick<
  ResourceActivitySelect,
  "type" | "actor" | "at"
>;

export type EffectRow = typeof effectTable.$inferSelect;

export type WorkResourceRow = ResourceSelect & {
  activities: WorkActivity[];
  associations: Pick<typeof taskAssociationTable.$inferSelect, "taskId">[];
  effect: EffectRow | null;
  repository: RepositorySelect;
};

export interface WorkItemGroup {
  root: WorkResourceRow;
  changeRequests: WorkResourceRow[];
  updatedAt: Date;
}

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
    repository: toRepositoryResponseDto(resource.repository),
    label,
    title,
    url,
    activities: resource.activities.map(({ type, actor, at }) => ({
      type,
      actor,
      at: at.toISOString(),
    })),
  };
}
