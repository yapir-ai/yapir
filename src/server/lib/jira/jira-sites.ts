import type { ConnectionOf } from "@server/lib/connections/connection.dto";
import type { ProjectSelect } from "@server/lib/db/schema";
import type { ApiEnv } from "@server/lib/env";
import { forbidden } from "@server/lib/errors/error.factory";

import { jiraSite } from "./jira-event";
import { jiraService } from "./jira.service";

// The connected Jira sites: each Jira Connection is one site, found by its host or by a project that links it.
export function jiraSites(
  connections: ConnectionOf<"jira">[],
  env: Pick<ApiEnv, "JIRA_API_URL">
) {
  const accesses = connections.map((connection) => ({
    connection,
    site: jiraSite(connection.url),
    service: jiraService(connection, env),
  }));

  const byHost = new Map(accesses.map((access) => [access.site.host, access]));

  const byId = new Map(
    accesses.map((access) => [access.connection.id, access])
  );

  const findHost = (host: string) => byHost.get(host);

  function requireProject({
    jiraConnectionId,
  }: Pick<ProjectSelect, "jiraConnectionId">) {
    const access = jiraConnectionId && byId.get(jiraConnectionId);

    if (!access) {
      throw forbidden("JIRA_SITE_NOT_LINKED");
    }

    return access;
  }

  return { size: accesses.length, findHost, requireProject };
}

export type JiraSites = ReturnType<typeof jiraSites>;
