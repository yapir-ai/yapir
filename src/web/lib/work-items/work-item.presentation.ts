import type { ResourceActivityType } from "@server/lib/resources/resource.dto";
import type { Repository } from "@web/lib/repositories/repository.collection";
import {
  CircleCheck,
  CircleDot,
  GitMerge,
  GitPullRequestArrow,
  GitPullRequestClosed,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { WorkItem, WorkResource } from "./work-item.collection";

export type WorkFact = WorkResource["activities"][number] & {
  resource: WorkResource;
  count: number;
};

const day = 86_400_000;

const changeRequestNouns = {
  github: "pull request",
  gitlab: "merge request",
} as const satisfies Record<Repository["provider"], string>;

export function changeRequestNoun(
  repositories: Pick<Repository, "provider">[]
) {
  const [provider, ...others] = new Set(
    repositories.map((repository) => repository.provider)
  );

  return provider && others.length === 0
    ? changeRequestNouns[provider]
    : "change request";
}

export const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export const resourceStates = {
  open: "Open",
  merged: "Merged",
  closed: "Closed",
} as const satisfies Record<WorkResource["state"], string>;

export const resourceIcons = {
  issue: { open: CircleDot, merged: CircleCheck, closed: CircleCheck },
  change_request: {
    open: GitPullRequestArrow,
    merged: GitMerge,
    closed: GitPullRequestClosed,
  },
} as const satisfies Record<
  WorkResource["type"],
  Record<WorkResource["state"], LucideIcon>
>;

export function workItemTitle({ root }: WorkItem) {
  return root.title ?? root.label;
}

export function workItemReferences({ root, changeRequests }: WorkItem) {
  return changeRequests.length > 0
    ? `${root.label} → ${changeRequests.map(({ label }) => label).join(", ")}`
    : root.label;
}

export function workItemFacts({ root, changeRequests }: WorkItem) {
  const activities = [root, ...changeRequests]
    .flatMap((resource) =>
      resource.activities.map((activity) => ({ ...activity, resource }))
    )
    .toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const facts: WorkFact[] = [];

  for (const activity of activities) {
    const last = facts.at(-1);

    if (
      last?.type === "commented" &&
      activity.type === "commented" &&
      last.resource === activity.resource &&
      last.actor?.name === activity.actor?.name
    ) {
      last.count += 1;
      last.at = activity.at;
    } else {
      facts.push({ ...activity, count: 1 });
    }
  }

  return facts;
}

export function workItemTime(item: WorkItem) {
  return workItemFacts(item).at(-1)?.at ?? item.updatedAt;
}

export const isRecent = (at: string, now: number) => Date.parse(at) > now - day;

const summaries = {
  opened: "Opened",
  approved: "Approved",
  changes_requested: "Changes requested",
  merged: "Merged",
  closed: "Closed",
  reopened: "Reopened",
} as const satisfies Record<Exclude<ResourceActivityType, "commented">, string>;

export function factSummary({ type, actor, count }: WorkFact) {
  if (type === "commented") {
    const comments = plural(count, "comment");

    return actor ? `${actor.name} left ${comments}` : comments;
  }

  return actor ? `${summaries[type]} by ${actor.name}` : summaries[type];
}

export function factVerb({ type, count }: WorkFact) {
  return {
    opened: "opened",
    approved: "approved",
    changes_requested: "requested changes on",
    commented: `left ${plural(count, "comment")} on`,
    merged: "merged",
    closed: "closed",
    reopened: "reopened",
  }[type];
}

const headlineFacts = [
  { type: "change_request", activity: "opened" },
  { type: "change_request", activity: "merged" },
  { type: "issue", activity: "opened" },
] as const satisfies {
  type: WorkResource["type"];
  activity: ResourceActivityType;
}[];

export function recentFacts(items: WorkItem[], now: number) {
  const recent = items.flatMap(({ root, changeRequests }) =>
    [root, ...changeRequests].flatMap(({ type, activities }) =>
      activities
        .filter(({ at }) => isRecent(at, now))
        .map((activity) => ({ type, activity: activity.type }))
    )
  );

  return headlineFacts.flatMap((fact) => {
    const count = recent.filter(
      ({ type, activity }) => type === fact.type && activity === fact.activity
    ).length;

    return count > 0 ? [{ ...fact, count }] : [];
  });
}
