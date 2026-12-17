export const gitlabMaintainer = {
  id: 4001,
  name: "Mona Maintainer",
  username: "mona",
  avatar_url: "https://gitlab.com/uploads/mona.png",
  email: "[REDACTED]",
};

export const gitlabHeadSha = "a".repeat(40);

export function mergeRequestApprovedPayload(override?: {
  user?: {
    id: number;
    name: string;
    username: string;
    avatar_url: string | null;
  };
}) {
  return {
    object_kind: "merge_request",
    event_type: "merge_request",
    user: gitlabMaintainer,
    project: {
      id: 1001,
      name: "playground",
      web_url: "https://gitlab.com/yapir/playground",
      path_with_namespace: "yapir/playground",
      default_branch: "main",
    },
    object_attributes: {
      id: 5007,
      iid: 7,
      title: "Add the report export",
      description: null,
      state: "opened",
      draft: false,
      author_id: 4002,
      source_branch: "report-export",
      target_branch: "main",
      merge_status: "can_be_merged",
      detailed_merge_status: "mergeable",
      created_at: "2026-08-31T09:00:00.000Z",
      updated_at: "2026-08-31T09:30:00.000Z",
      last_commit: {
        id: gitlabHeadSha,
        message: "feat: add the report export\n",
      },
      assignee_ids: [],
      reviewer_ids: [],
      labels: [],
      url: "https://gitlab.com/yapir/playground/-/merge_requests/7",
      action: "approved",
    },
    labels: [],
    changes: {},
    reviewers: [],
    ...override,
  };
}
