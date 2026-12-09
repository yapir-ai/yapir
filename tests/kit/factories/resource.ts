import { resourceTable } from "@server/lib/db/schema";
import type { ResourceSelect } from "@server/lib/db/schema";

export function resourceRow({
  repositoryId,
  ...override
}: Pick<ResourceSelect, "repositoryId"> &
  Partial<ResourceSelect>): ResourceSelect {
  return {
    id: "01960000-0000-7000-8000-000000000901",
    integration: "github",
    host: "github.com",
    kind: "issue",
    externalId: "8001#3",
    type: "change_request",
    repositoryId,
    state: "open",
    presentation: { label: "#3" },
    createdAt: new Date("2026-08-31T09:20:00Z"),
    updatedAt: new Date("2026-08-31T09:20:00Z"),
    ...override,
  };
}

resourceRow.table = resourceTable;
