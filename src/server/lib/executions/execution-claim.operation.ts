import type { Db } from "@server/lib/db";
import type { ApiEnv } from "@server/lib/env";
import { unauthorized } from "@server/lib/errors/error.factory";
import type { ModelProviderResolveOperation } from "@server/lib/model-providers/model-provider-resolve.operation";
import {
  ciRepository,
  claimContext,
} from "@server/lib/tasks/task-claim-context";
import type { TaskLifecycle } from "@server/lib/tasks/task.lifecycle";
import type { TaskService } from "@server/lib/tasks/task.service";

import type { Dispatchers } from "./dispatcher";
import type { ExecutionClaimRequestDto } from "./execution-claim.dto";
import { createSecret, hashSecret, isClaimId } from "./execution-secret";

export function executionClaimOperation({
  db,
  env,
  dispatchers,
  taskService,
  taskLifecycle,
  modelProviderResolveOperation,
}: {
  db: Db;
  env: ApiEnv;
  dispatchers: Promise<Dispatchers>;
  taskService: TaskService;
  taskLifecycle: TaskLifecycle;
  modelProviderResolveOperation: ModelProviderResolveOperation;
}) {
  async function execute({
    executionId,
    claimId,
    identityToken,
  }: ExecutionClaimRequestDto) {
    const execution =
      isClaimId(claimId, executionId, env) &&
      (await db.query.executionTable.findFirst({
        where: { id: executionId },
      }));

    if (!execution) {
      throw unauthorized("EXECUTION_CLAIM_INVALID");
    }

    const context = await taskService.load(execution.taskId);
    const dispatcher = (await dispatchers).get(execution.dispatcher)!;
    await dispatcher.authenticate(identityToken, ciRepository(context));

    const runner = await claimContext(
      { db, modelProviderResolveOperation },
      context
    );

    const token = createSecret();

    const claim = await taskLifecycle.claim(execution, hashSecret(token), {
      agentId: context.agent.id,
      modelProviderId: context.agent.modelProviderId,
      model: context.agent.model,
      effort: context.agent.effort,
      harness: context.agent.harness,
    });

    return claim.claimed
      ? { claimed: true as const, token, taskId: execution.taskId, ...runner }
      : claim;
  }

  return { execute };
}
