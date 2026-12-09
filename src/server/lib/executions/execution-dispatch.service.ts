import type { ExecutionSelect } from "@server/lib/db/schema";
import type { ApiEnv } from "@server/lib/env";

import type { Dispatchers, QueuedExecution } from "./dispatcher";
import { deriveClaimId } from "./execution-secret";

export function executionDispatchService({
  env,
  dispatchers,
}: {
  env: ApiEnv;
  dispatchers: Promise<Dispatchers>;
}) {
  async function dispatch(
    { id, taskId, dispatcher }: ExecutionSelect,
    ciRepository: QueuedExecution["ciRepository"]
  ) {
    await (await dispatchers).get(dispatcher)?.dispatch({
      dispatcher,
      ciRepository,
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
