import type { Db } from "@server/lib/db";
import { resourceActivityTable, resourceTable } from "@server/lib/db/schema";
import type { ResourceActivitySelect } from "@server/lib/db/schema";
import type {
  PreparedEvent,
  ResourceReference,
} from "@server/lib/events/event-definition";
import { and, eq, lt, lte, notExists } from "drizzle-orm";

import type { ResourceActivityType } from "./resource.dto";

type Activity = Pick<ResourceActivitySelect, "type" | "actor">;

const stateChanges = new Set<ResourceActivityType>([
  "opened",
  "merged",
  "closed",
  "reopened",
]);

export async function observeResources(
  db: Db,
  at: Date,
  event: PreparedEvent,
  activity: Activity | undefined
) {
  const repository = await db.query.repositoryTable.findFirst({
    columns: { id: true },
    where: { host: event.source.host, externalId: event.source.externalId },
  });

  if (!repository) {
    return;
  }

  const superseded = activity && stateChanges.has(activity.type) ? lte : lt;

  for (const { reference, presentation, tracked } of event.resources) {
    if (!tracked) {
      continue;
    }

    await db
      .insert(resourceTable)
      .values({
        ...reference,
        ...tracked,
        repositoryId: repository.id,
        presentation,
        createdAt: at,
      })
      .onConflictDoUpdate({
        target: [
          resourceTable.integration,
          resourceTable.host,
          resourceTable.kind,
          resourceTable.externalId,
        ],
        set: { ...tracked, presentation },
        setWhere: and(
          superseded(resourceTable.updatedAt, tracked.updatedAt),
          notExists(
            db
              .select({ id: resourceActivityTable.id })
              .from(resourceActivityTable)
              .where(
                and(
                  eq(resourceActivityTable.resourceId, resourceTable.id),
                  eq(resourceActivityTable.eventId, event.id)
                )
              )
          )
        ),
      });

    if (!activity) {
      continue;
    }

    await recordActivity(db, reference, event.authored, {
      ...activity,
      eventId: event.id,
      at,
    });
  }
}

export async function recordActivity(
  db: Db,
  reference: ResourceReference,
  authored: ResourceReference | null,
  activity: Activity & Pick<ResourceActivitySelect, "eventId" | "at">
) {
  const resource = await db.query.resourceTable.findFirst({
    columns: { id: true },
    where: reference,
  });

  if (!resource) {
    return;
  }

  await db
    .insert(resourceActivityTable)
    .values({
      ...activity,
      resourceId: resource.id,
      authoredIntegration: authored?.integration,
      authoredHost: authored?.host,
      authoredKind: authored?.kind,
      authoredExternalId: authored?.externalId,
    })
    .onConflictDoNothing();
}
