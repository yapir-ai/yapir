import type { ConnectionOf } from "@server/lib/connections/connection.dto";
import type { Db } from "@server/lib/db";
import type { EffectService } from "@server/lib/effects/effect.service";
import type { EventFilterService } from "@server/lib/events/event-filter.service";

import { gitlabIssueEvents } from "./gitlab-issue.events";
import { gitlabMergeRequestEvents } from "./gitlab-merge-request.events";
import { gitlabRepositoryEvents } from "./gitlab-repository.events";

export function gitlabEvents(
  connection: ConnectionOf<"gitlab"> | undefined,
  services: {
    db: Db;
    effectService: EffectService;
    eventFilterService: EventFilterService;
  }
) {
  const eventServices = {
    ...services,
    host: () => new URL(connection!.url).hostname,
  };

  return [
    ...gitlabIssueEvents(eventServices),
    ...gitlabMergeRequestEvents(eventServices),
    ...gitlabRepositoryEvents(eventServices),
  ];
}
