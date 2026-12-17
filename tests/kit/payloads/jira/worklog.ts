import { issue, reporter } from "./issue";

const worklogCreated = {
  timestamp: 1_792_503_485_570,
  webhookEvent: "worklog_created",
  worklog: {
    self: `${issue.self}/worklog/10010`,
    author: reporter,
    updateAuthor: reporter,
    created: "2026-10-20T15:38:05.570+0200",
    updated: "2026-10-20T15:38:05.570+0200",
    started: "2026-10-20T14:38:05.570+0200",
    timeSpent: "1h",
    timeSpentSeconds: 3600,
    id: "10010",
    issueId: issue.id,
  },
};

export function worklogCreatedPayload(
  override?: Partial<typeof worklogCreated>
) {
  return { ...worklogCreated, ...override };
}
