import type { Db } from "@server/lib/db";
import {
  repositoryTable,
  resourceActivityTable,
  resourceTable,
} from "@server/lib/db/schema";
import type { ResourceActivitySelect } from "@server/lib/db/schema";
import type { PreparedEvent } from "@server/lib/events/event-definition";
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
  for (const { reference, presentation, tracked } of event.resources) {
    if (!tracked) {
      continue;
    }

    const [repository] = await db
      .select({ id: repositoryTable.id })
      .from(repositoryTable)
      .where(
        and(
          eq(repositoryTable.host, event.source.host),
          eq(repositoryTable.externalId, event.source.externalId)
        )
      );

    if (!repository) {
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
          (activity && stateChanges.has(activity.type) ? lte : lt)(
            resourceTable.updatedAt,
            tracked.updatedAt
          ),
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

    const resource = await db.query.resourceTable.findFirst({
      columns: { id: true },
      where: reference,
    });

    await db
      .insert(resourceActivityTable)
      .values({
        ...activity,
        resourceId: resource!.id,
        eventId: event.id,
        at,
      })
      .onConflictDoNothing();
  }
}
