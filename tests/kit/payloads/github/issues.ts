import type { EmitterWebhookEvent } from "@octokit/webhooks";

import { maintainer, pullRequestOpenedPayload } from "./pull-request";

type IssuesOpenedPayload = EmitterWebhookEvent<"issues.opened">["payload"];

type IssuesClosedPayload = EmitterWebhookEvent<"issues.closed">["payload"];

type IssuesEditedPayload = EmitterWebhookEvent<"issues.edited">["payload"];

export const issue = {
  url: "https://api.github.com/repos/octo-org/octo-repo/issues/206",
  repository_url: "https://api.github.com/repos/octo-org/octo-repo",
  labels_url:
    "https://api.github.com/repos/octo-org/octo-repo/issues/206/labels{/name}",
  comments_url:
    "https://api.github.com/repos/octo-org/octo-repo/issues/206/comments",
  events_url:
    "https://api.github.com/repos/octo-org/octo-repo/issues/206/events",
  html_url: "https://github.com/octo-org/octo-repo/issues/206",
  id: 9008,
  node_id: "N_0008",
  number: 206,
  title: "Fix the release notes link",
  user: maintainer,
  labels: [],
  state: "open",
  locked: false,
  assignee: null,
  assignees: [],
  milestone: null,
  comments: 0,
  created_at: "2026-11-12T14:33:42Z",
  updated_at: "2026-11-12T14:33:42Z",
  closed_at: null,
  author_association: "MEMBER",
  active_lock_reason: null,
  body: "The link in the release notes is broken.",
  reactions: {
    url: "https://api.github.com/repos/octo-org/octo-repo/issues/206/reactions",
    total_count: 0,
    "+1": 0,
    "-1": 0,
    laugh: 0,
    hooray: 0,
    confused: 0,
    heart: 0,
    rocket: 0,
    eyes: 0,
  },
  timeline_url:
    "https://api.github.com/repos/octo-org/octo-repo/issues/206/timeline",
  performed_via_github_app: null,
  state_reason: null,
} satisfies IssuesOpenedPayload["issue"];

const closedIssue: IssuesClosedPayload["issue"] = {
  ...issue,
  state: "closed",
  updated_at: "2026-11-12T14:33:52Z",
  closed_at: "2026-11-12T14:33:51Z",
  state_reason: "completed",
};

export function issuesOpenedPayload(
  override?: Partial<IssuesOpenedPayload>
): IssuesOpenedPayload {
  const { repository, organization, installation } = pullRequestOpenedPayload();

  return {
    action: "opened",
    issue,
    repository,
    organization,
    installation,
    sender: maintainer,
    ...override,
  };
}

export function issuesClosedPayload(
  override?: Partial<IssuesClosedPayload>
): IssuesClosedPayload {
  return {
    ...issuesOpenedPayload(),
    action: "closed",
    issue: closedIssue,
    ...override,
  };
}

export function issuesEditedPayload(
  override?: Partial<IssuesEditedPayload>
): IssuesEditedPayload {
  return {
    ...issuesOpenedPayload(),
    action: "edited",
    issue: { ...issue, updated_at: closedIssue.updated_at },
    changes: { body: { from: "The link is broken." } },
    ...override,
  };
}
