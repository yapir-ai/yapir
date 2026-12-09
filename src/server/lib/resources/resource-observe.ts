import type { Db } from "@server/lib/db";
import {
  effectTable,
  repositoryTable,
  resourceActivityTable,
  resourceTable,
  taskAssociationTable,
} from "@server/lib/db/schema";
import type { ResourceActivitySelect } from "@server/lib/db/schema";
import type {
  PreparedEvent,
  ResourceReference,
} from "@server/lib/events/event-definition";
import { and, eq, exists, notExists, or, sql } from "drizzle-orm";

type Activity = Pick<ResourceActivitySelect, "type" | "actor">;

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

    const repository = await knownResourceRepository(
      db,
      event.source,
      reference
    );

    if (!repository) {
      continue;
    }

    const [resource] = await db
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
        set: {
          state: sql`case when ${resourceTable.state} = 'merged' then ${resourceTable.state} else excluded.state end`,
          presentation,
        },
        setWhere: notExists(
          db
            .select({ id: resourceActivityTable.id })
            .from(resourceActivityTable)
            .where(
              and(
                eq(resourceActivityTable.resourceId, resourceTable.id),
                eq(resourceActivityTable.eventId, event.id)
              )
            )
        ),
      })
      .returning({ id: resourceTable.id });

    if (resource && activity) {
      await db
        .insert(resourceActivityTable)
        .values({
          ...activity,
          resourceId: resource.id,
          eventId: event.id,
          at,
        })
        .onConflictDoNothing();
    }
  }
}

async function knownResourceRepository(
  db: Db,
  source: ResourceReference,
  reference: ResourceReference
) {
  const referencing = (
    table: typeof effectTable | typeof taskAssociationTable
  ) =>
    exists(
      db
        .select({ kind: table.kind })
        .from(table)
        .where(
          and(
            eq(table.integration, reference.integration),
            eq(table.host, reference.host),
            eq(table.kind, reference.kind),
            eq(table.externalId, reference.externalId)
          )
        )
    );

  const [repository] = await db
    .select({ id: repositoryTable.id })
    .from(repositoryTable)
    .where(
      and(
        eq(repositoryTable.host, source.host),
        eq(repositoryTable.externalId, source.externalId),
        or(referencing(effectTable), referencing(taskAssociationTable))
      )
    );

  return repository;
}
