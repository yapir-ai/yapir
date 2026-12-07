import type { EmitterWebhookEvent } from "@octokit/webhooks";

import {
  maintainer,
  pullRequest,
  pullRequestOpenedPayload,
} from "./pull-request";

type PullRequestReviewSubmittedPayload =
  EmitterWebhookEvent<"pull_request_review.submitted">["payload"];

export function pullRequestReviewSubmittedPayload(
  override?: Partial<PullRequestReviewSubmittedPayload>
): PullRequestReviewSubmittedPayload {
  const { repository, organization, installation } = pullRequestOpenedPayload();

  return {
    action: "submitted",
    review: {
      id: 9007,
      node_id: "N_0007",
      user: maintainer,
      body: "Looks good.",
      commit_id: pullRequest.head.sha,
      submitted_at: "2026-10-30T08:10:41Z",
      state: "approved",
      html_url:
        "https://github.com/octo-org/octo-repo/pull/202#pullrequestreview-9007",
      pull_request_url:
        "https://api.github.com/repos/octo-org/octo-repo/pulls/202",
      author_association: "MEMBER",
      _links: {
        html: {
          href: "https://github.com/octo-org/octo-repo/pull/202#pullrequestreview-9007",
        },
        pull_request: {
          href: "https://api.github.com/repos/octo-org/octo-repo/pulls/202",
        },
      },
    },
    pull_request: pullRequest,
    repository,
    organization,
    installation,
    sender: maintainer,
    ...override,
  };
}
