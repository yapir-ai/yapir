import type { ResourceActivityType } from "@server/lib/resources/resource.dto";
import type { Status } from "@web/components/ui/status";
import {
  CircleAlert,
  CircleCheck,
  CircleDot,
  CirclePlus,
  CircleX,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequestArrow,
  GitPullRequestClosed,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

import type { WorkItem, WorkResource } from "./work-item.collection";

type WorkFact = WorkResource["activities"][number] & {
  resource: WorkResource;
  count: number;
};

const day = 86_400_000;

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

type Tone = NonNullable<ComponentProps<typeof Status>["tone"]>;

export const resourceStates = {
  open: { label: "Open", tone: "success" },
  merged: { label: "Merged", tone: "info" },
  closed: { label: "Closed", tone: "muted" },
} as const satisfies Record<
  WorkResource["state"],
  { label: string; tone: Tone }
>;

export const activityFacts = {
  opened: { icon: CirclePlus, tone: "muted", verb: () => "opened" },
  pushed: { icon: GitCommitHorizontal, tone: "muted", verb: () => "pushed to" },
  commented: {
    icon: MessageSquare,
    tone: "muted",
    verb: (count: number) => `left ${plural(count, "comment")} on`,
  },
  approved: { icon: CircleCheck, tone: "success", verb: () => "approved" },
  changes_requested: {
    icon: CircleAlert,
    tone: "warning",
    verb: () => "requested changes on",
  },
  merged: { icon: GitMerge, tone: "info", verb: () => "merged" },
  closed: { icon: CircleX, tone: "muted", verb: () => "closed" },
  reopened: { icon: RotateCcw, tone: "muted", verb: () => "reopened" },
} as const satisfies Record<
  ResourceActivityType,
  { icon: LucideIcon; tone: Tone; verb: (count: number) => string }
>;

const foldedTypes = new Set<ResourceActivityType>(["commented", "pushed"]);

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
      last?.type === activity.type &&
      foldedTypes.has(activity.type) &&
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

export const isRecent = (at: string, now: number) => Date.parse(at) > now - day;

export function factPredicate({ type, count, resource }: WorkFact) {
  return `${activityFacts[type].verb(count)} ${resource.label}`;
}

export function factSentence(fact: WorkFact) {
  return `${fact.actor?.name ?? "Someone"} ${factPredicate(fact)}`;
}
