import type { Db } from "@server/lib/db";
import type { ResourceReference } from "@server/lib/events/event-definition";

import type { JiraSites } from "./jira-sites";

export function jiraEventCandidates(db: Db, sites: Promise<JiraSites>) {
  return async ({ source }: { source: ResourceReference }) =>
    await db.query.automationTable.findMany({
      where: {
        enabled: true,
        project: {
          jiraConnectionId: (await sites).findHost(source.host)!.connection.id,
        },
      },
    });
}
