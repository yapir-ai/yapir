import type { CurrentUser } from "@server/lib/auth/current-user";
import type { Db } from "@server/lib/db";
import { notFound } from "@server/lib/errors/error.factory";

import type { TaskStopParamsDto } from "./task-stop.dto";
import type { TaskLifecycle } from "./task.lifecycle";

export function taskStopOperation({
  db,
  currentUser,
  taskLifecycle,
}: {
  db: Db;
  currentUser: CurrentUser;
  taskLifecycle: TaskLifecycle;
}) {
  async function execute({ taskId }: TaskStopParamsDto) {
    const task = await db.query.taskTable.findFirst({
      columns: {},
      with: { automation: { columns: { projectId: true } } },
      where: { id: taskId },
    });

    if (
      !task ||
      !(await currentUser.hasProjectAccess("write", task.automation.projectId))
    ) {
      throw notFound("TASK_NOT_FOUND");
    }

    const user = await currentUser.get();

    await taskLifecycle.stop(taskId, user.id);
  }

  return { execute };
}
