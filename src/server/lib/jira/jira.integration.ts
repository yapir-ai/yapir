import type { Db } from "@server/lib/db";
import type { EffectService } from "@server/lib/effects/effect.service";
import type { EventFilterService } from "@server/lib/events/event-filter.service";
import type { TaskService } from "@server/lib/tasks/task.service";

import { jiraEventCandidates } from "./jira-event-candidates";
import { jiraIssueEvents } from "./jira-issue.events";
import type { JiraSites } from "./jira-sites";
import { jiraCapabilities } from "./jira.capabilities";

export function jiraIntegration(
  sites: JiraSites,
  {
    db,
    effectService,
    eventFilterService,
    taskService,
  }: {
    db: Db;
    effectService: EffectService;
    eventFilterService: EventFilterService;
    taskService: TaskService;
  }
) {
  return {
    events: jiraIssueEvents({
      effectService,
      eventFilterService,
      findCandidates: jiraEventCandidates(db, sites),
    }),
    capabilities: jiraCapabilities({ sites, taskService, effectService }),
  };
}

export type JiraIntegration = ReturnType<typeof jiraIntegration>;
