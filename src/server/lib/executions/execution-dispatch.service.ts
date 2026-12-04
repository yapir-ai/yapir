import type { Db } from "@server/lib/db";
import type { ExecutionSelect } from "@server/lib/db/schema";
import type { ApiEnv } from "@server/lib/env";

import type { Dispatchers } from "./dispatcher";
import { deriveClaimId } from "./execution-secret";

export function executionDispatchService({
  db,
  env,
  dispatchers,
}: {
  db: Db;
  env: ApiEnv;
  dispatchers: Promise<Dispatchers>;
}) {
  async function dispatch({ id, taskId, dispatcher }: ExecutionSelect) {
    const task = await db.query.taskTable.findFirst({
      columns: {},
      with: {
        automation: {
          columns: {},
          with: { ciRepository: { columns: { path: true } } },
        },
      },
      where: { id: taskId },
    });

    await (await dispatchers).get(dispatcher)?.dispatch({
      dispatcher,
      ciRepository: task!.automation.ciRepository,
      payload: {
        executionId: id,
        claimId: deriveClaimId(id, env),
        cacheKey: taskId,
        serverUrl: env.SERVER_URL,
        image: env.RUNNER_IMAGE,
      },
    });
  }

  async function release({ id, dispatcher }: ExecutionSelect) {
    await (await dispatchers).get(dispatcher)?.release({ id });
  }

  return { dispatch, release };
}

export type ExecutionDispatchService = ReturnType<
  typeof executionDispatchService
>;
