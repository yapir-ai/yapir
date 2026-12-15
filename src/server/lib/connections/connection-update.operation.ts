import type { CurrentUser } from "@server/lib/auth/current-user";
import type { Db } from "@server/lib/db";
import { connectionTable } from "@server/lib/db/schema";
import {
  badRequest,
  conflict,
  notFound,
} from "@server/lib/errors/error.factory";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import type { ConnectionInfoParamsDto } from "./connection-info.dto";
import type { ConnectionUpdateRequestDto } from "./connection-update.dto";
import {
  ConnectionSchema,
  toConnectionFields,
  toConnectionRow,
  toResponseDto,
} from "./connection.dto";

export function connectionUpdateOperation({
  db,
  currentUser,
}: {
  db: Db;
  currentUser: CurrentUser;
}) {
  async function execute(
    { connectionId }: ConnectionInfoParamsDto,
    requestDto: ConnectionUpdateRequestDto
  ) {
    await currentUser.requireAdmin();

    const current = await db.query.connectionTable.findFirst({
      where: { id: connectionId },
    });

    if (!current) {
      throw notFound("CONNECTION_NOT_FOUND");
    }

    // The resulting Connection must be valid for its type, not only the changed fields.
    const result = ConnectionSchema.safeParse({
      ...toConnectionFields(current),
      ...requestDto,
    });

    if (!result.success) {
      throw badRequest("CONNECTION_INVALID", z.prettifyError(result.error));
    }

    if (
      result.data.type === "jira" &&
      (await isSiteOfAnotherConnection(result.data.url, connectionId))
    ) {
      throw conflict("CONNECTION_EXISTS");
    }

    const [connection] = await db
      .update(connectionTable)
      .set(toConnectionRow(result.data))
      .where(eq(connectionTable.id, connectionId))
      .returning();

    return toResponseDto(connection!);
  }

  async function isSiteOfAnotherConnection(url: string, connectionId: string) {
    const [other] = await db
      .select({ id: connectionTable.id })
      .from(connectionTable)
      .where(
        and(
          eq(connectionTable.type, "jira"),
          ne(connectionTable.id, connectionId),
          sql`${connectionTable.settings}->>'url' = ${url}`
        )
      )
      .limit(1);

    return other !== undefined;
  }

  return { execute };
}
