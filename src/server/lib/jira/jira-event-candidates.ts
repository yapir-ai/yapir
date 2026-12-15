import type { Db } from "@server/lib/db";
import type { ResourceReference } from "@server/lib/events/event-definition";

import type { JiraSites } from "./jira-sites";

// The enabled automations of the projects that link the site of the event: its delivery proved the site connected.
export function jiraEventCandidates(db: Db, sites: JiraSites) {
  return async ({ source }: { source: ResourceReference }) =>
    await db.query.automationTable.findMany({
      where: {
        enabled: true,
        project: {
          jiraConnectionId: sites.findHost(source.host)!.connection.id,
        },
      },
    });
}
