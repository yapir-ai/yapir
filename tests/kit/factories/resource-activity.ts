import { resourceActivityTable } from "@server/lib/db/schema";
import type { ResourceActivitySelect } from "@server/lib/db/schema";

export function resourceActivityRow({
  resourceId,
  ...override
}: Pick<ResourceActivitySelect, "resourceId"> &
  Partial<ResourceActivitySelect>): ResourceActivitySelect {
  return {
    id: "01960000-0000-7000-8000-000000000902",
    resourceId,
    eventId: "github:github.com:delivery-0",
    type: "opened",
    actor: {
      name: "Implementer",
      agentId: "01960000-0000-7000-8000-000000000903",
    },
    authoredIntegration: null,
    authoredHost: null,
    authoredKind: null,
    authoredExternalId: null,
    at: new Date("2026-08-31T09:20:00Z"),
    ...override,
  };
}

resourceActivityRow.table = resourceActivityTable;
