const site = "https://example.atlassian.net";

export const reporter = {
  self: `${site}/rest/api/2/user?accountId=5b10ac8d82e05b22cc7d4ef5`,
  accountId: "5b10ac8d82e05b22cc7d4ef5",
  avatarUrls: { "48x48": "https://avatar.example.com/mia.png" },
  displayName: "Mia Krystof",
  active: true,
  timeZone: "Europe/Paris",
  accountType: "atlassian",
};

export const issue = {
  id: "10002",
  self: `${site}/rest/api/2/issue/10002`,
  key: "KAN-3",
  fields: {
    summary: "Fix the login page",
    issuetype: {
      self: `${site}/rest/api/2/issuetype/10001`,
      id: "10001",
      name: "Task",
      subtask: false,
    },
    project: {
      self: `${site}/rest/api/2/project/10000`,
      id: "10000",
      key: "KAN",
      name: "Kanban",
      projectTypeKey: "software",
    },
    status: {
      self: `${site}/rest/api/2/status/10000`,
      id: "10000",
      name: "To Do",
    },
    description: "The login page shows a blank screen.",
    labels: [],
    assignee: null,
    reporter,
    priority: {
      self: `${site}/rest/api/2/priority/3`,
      id: "3",
      name: "Medium",
    },
  },
};

const issueCreated = {
  timestamp: 1_792_503_485_570,
  webhookEvent: "jira:issue_created",
  issue_event_type_name: "issue_created",
  user: reporter,
  issue,
};

// An issue_created delivery of a Jira webhook.
export function issueCreatedPayload(override?: Partial<typeof issueCreated>) {
  return { ...issueCreated, ...override };
}
