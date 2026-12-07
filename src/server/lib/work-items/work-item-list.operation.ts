import type { CurrentUser } from "@server/lib/auth/current-user";
import type { Db } from "@server/lib/db";

import type {
  WorkItemGroup,
  WorkItemListRequestDto,
  WorkResourceRow,
} from "./work-item-list.dto";
import { toResponseDto } from "./work-item-list.dto";

export function workItemListOperation({
  db,
  currentUser,
}: {
  db: Db;
  currentUser: CurrentUser;
}) {
  async function execute({ projectId, offset, limit }: WorkItemListRequestDto) {
    const resources = await findResources(projectId);

    return {
      items: linkWorkItems(resources)
        .slice(offset, offset + limit)
        .map(toResponseDto),
    };
  }

  async function findResources(projectId: string) {
    const inProject = {
      task: {
        automation: {
          projectId,
          project: await currentUser.readableProjects(),
        },
      },
    } as const;

    return await db.query.resourceTable.findMany({
      where: { OR: [{ associations: inProject }, { effects: inProject }] },
      with: {
        activities: { orderBy: { at: "asc", id: "asc" } },
        associations: {
          where: inProject,
          orderBy: { createdAt: "asc", taskId: "asc" },
        },
        effects: { where: inProject },
      },
      orderBy: { updatedAt: "desc", id: "desc" },
    });
  }

  return { execute };
}

export function linkWorkItems(resources: WorkResourceRow[]) {
  const issuesByTask = new Map<string, WorkResourceRow[]>();

  for (const resource of resources) {
    if (resource.type !== "issue") {
      continue;
    }

    for (const { taskId } of resource.associations) {
      if (taskId !== resource.effects[0]?.taskId) {
        issuesByTask.set(taskId, [
          ...(issuesByTask.get(taskId) ?? []),
          resource,
        ]);
      }
    }
  }

  const groups = new Map<string, Omit<WorkItemGroup, "updatedAt">>();

  for (const resource of resources) {
    const [effect] = resource.effects;

    const issues =
      effect && resource.type === "change_request"
        ? issuesByTask.get(effect.taskId)
        : undefined;

    const issue = issues?.length === 1 ? issues[0] : undefined;
    const root = issue ?? resource;
    const group = groups.get(root.id) ?? { root, changeRequests: [] };

    if (issue) {
      group.changeRequests.push(resource);
    }

    groups.set(root.id, group);
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      updatedAt: new Date(
        Math.max(
          ...[group.root, ...group.changeRequests].map(({ updatedAt }) =>
            updatedAt.getTime()
          )
        )
      ),
    }))
    .toSorted(
      (a, b) =>
        b.updatedAt.getTime() - a.updatedAt.getTime() ||
        b.root.id.localeCompare(a.root.id)
    );
}
