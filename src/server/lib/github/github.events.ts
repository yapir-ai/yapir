import type { Db } from "@server/lib/db";
import type { EffectService } from "@server/lib/effects/effect.service";
import type { EventFilterService } from "@server/lib/events/event-filter.service";

import { githubIssueEvents } from "./github-issue.events";
import { githubPullRequestEvents } from "./github-pull-request.events";
import { githubRepositoryEvents } from "./github-repository.events";

export function githubEvents(services: {
  db: Db;
  effectService: EffectService;
  eventFilterService: EventFilterService;
}) {
  return [
    ...githubIssueEvents(services),
    ...githubPullRequestEvents(services),
    ...githubRepositoryEvents(services),
  ];
}
