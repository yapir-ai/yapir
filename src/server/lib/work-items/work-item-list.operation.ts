import type { CurrentUser } from "@server/lib/auth/current-user";
import type { Db } from "@server/lib/db";

import type {
  EffectRow,
  WorkActivity,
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

    const resources = await db.query.resourceTable.findMany({
      where: { OR: [{ associations: inProject }, { effect: inProject }] },
      with: {
        activities: { with: { effect: true } },
        associations: {
          where: inProject,
          orderBy: { createdAt: "asc", taskId: "asc" },
        },
        effect: { where: inProject },
        repository: true,
      },
      orderBy: { createdAt: "asc", id: "asc" },
    });

    return resources.map((resource) => ({
      ...resource,
      activities: activitiesOf(resource),
    }));
  }

  return { execute };
}

const agentOf = ({ agentName, agentId }: EffectRow) => ({
  name: agentName,
  agentId,
});

function activitiesOf({
  activities,
  effect,
}: {
  activities: (WorkActivity & { effect: EffectRow | null })[];
  effect: EffectRow | null;
}) {
  const attributed = activities.map((activity) => ({
    type: activity.type,
    at: activity.at,
    actor: activity.effect ? agentOf(activity.effect) : activity.actor,
  }));

  const known: WorkActivity[] = effect
    ? [
        { type: "opened", actor: agentOf(effect), at: effect.createdAt },
        ...attributed.filter(({ type }) => type !== "opened"),
      ]
    : attributed;

  return known.toSorted((a, b) => a.at.getTime() - b.at.getTime());
}

const changedAt = ({ activities, createdAt }: WorkResourceRow) =>
  (activities.at(-1)?.at ?? createdAt).getTime();

function linkWorkItems(resources: WorkResourceRow[]): WorkItemGroup[] {
  const issuesByTask = new Map<string, WorkResourceRow[]>();

  for (const issue of resources) {
    if (issue.type !== "issue") {
      continue;
    }

    for (const { taskId } of issue.associations) {
      if (taskId !== issue.effect?.taskId) {
        issuesByTask.set(taskId, [...(issuesByTask.get(taskId) ?? []), issue]);
      }
    }
  }

  const groups = new Map<string, Omit<WorkItemGroup, "updatedAt">>();

  for (const resource of resources) {
    const issues =
      resource.type === "change_request" && resource.effect
        ? issuesByTask.get(resource.effect.taskId)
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
        Math.max(...[group.root, ...group.changeRequests].map(changedAt))
      ),
    }))
    .toSorted(
      (a, b) =>
        b.updatedAt.getTime() - a.updatedAt.getTime() ||
        b.root.id.localeCompare(a.root.id)
    );
}
