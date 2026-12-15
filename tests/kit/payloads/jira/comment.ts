import { issue, reporter } from "./issue";

const commentCreated = {
  timestamp: 1_792_503_485_570,
  webhookEvent: "comment_created",
  comment: {
    self: `${issue.self}/comment/10005`,
    id: "10005",
    author: reporter,
    body: "The blank screen comes from the new router.",
    updateAuthor: reporter,
    created: "2026-10-20T15:38:05.570+0200",
    updated: "2026-10-20T15:38:05.570+0200",
    jsdPublic: true,
  },
  issue: {
    id: issue.id,
    self: issue.self,
    key: issue.key,
    fields: {
      summary: issue.fields.summary,
      issuetype: issue.fields.issuetype,
      project: issue.fields.project,
      assignee: null,
      priority: null,
      status: issue.fields.status,
    },
  },
  eventType: "primaryAction",
};

// A comment_created delivery of a Jira webhook.
export function commentCreatedPayload(
  override?: Partial<typeof commentCreated>
) {
  return { ...commentCreated, ...override };
}
