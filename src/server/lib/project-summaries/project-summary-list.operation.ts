import type { CurrentUser } from "@server/lib/auth/current-user";
import type { Db } from "@server/lib/db";
import {
  automationTable,
  executionTable,
  taskTable,
} from "@server/lib/db/schema";
import { readableProjectFilter } from "@server/lib/metrics/metrics.query";
import {
  EmptyFilter,
  and,
  desc,
  eq,
  getTableColumns,
  inArray,
} from "drizzle-orm";

import type { ProjectSummaryListRequestDto } from "./project-summary-list.dto";
import { toResponseDto } from "./project-summary.dto";

export function projectSummaryListOperation({
  db,
  currentUser,
}: {
  db: Db;
  currentUser: CurrentUser;
}) {
  async function execute({
    id,
    offset,
    limit,
    order,
  }: ProjectSummaryListRequestDto) {
    const [projects, lastExecutions] = await Promise.all([
      db.query.projectTable.findMany({
        columns: { id: true },
        with: { repositories: { columns: { id: true } } },
        where: {
          id: id ? { in: id } : EmptyFilter,
          AND: [await currentUser.readableProjects()],
        },
        orderBy: { id: order },
        offset,
        limit,
      }),
      db
        .selectDistinctOn([automationTable.projectId], {
          projectId: automationTable.projectId,
          execution: getTableColumns(executionTable),
        })
        .from(executionTable)
        .innerJoin(taskTable, eq(taskTable.id, executionTable.taskId))
        .innerJoin(
          automationTable,
          eq(automationTable.id, taskTable.automationId)
        )
        .where(
          and(
            id ? inArray(automationTable.projectId, id) : undefined,
            await readableProjectFilter(
              db,
              currentUser,
              automationTable.projectId
            )
          )
        )
        .orderBy(automationTable.projectId, desc(executionTable.id)),
    ]);

    return {
      items: projects.map((project) =>
        toResponseDto(
          project,
          lastExecutions.find(({ projectId }) => projectId === project.id)
            ?.execution
        )
      ),
    };
  }

  return { execute };
}
