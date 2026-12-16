import type { Clock } from "@server/lib/clock/clock";
import type { Db, Transaction } from "@server/lib/db";
import {
  executionTable,
  taskEventTable,
  taskTable,
} from "@server/lib/db/schema";
import type { ExecutionSelect, TaskSelect } from "@server/lib/db/schema";
import type { EffectService } from "@server/lib/effects/effect.service";
import { notFound } from "@server/lib/errors/error.factory";
import type {
  EventNotificationData,
  EventResource,
  PreparedEvent,
} from "@server/lib/events/event-definition";
import type { ExecutionDispatchService } from "@server/lib/executions/execution-dispatch.service";
import type { ExecutionFailRequestDto } from "@server/lib/executions/execution-fail.dto";
import {
  claimTimeout,
  leaseDuration,
  pullInterval,
} from "@server/lib/executions/execution-lease";
import type { ExecutionPullRequestDto } from "@server/lib/executions/execution-pull.dto";
import { usageColumns } from "@server/lib/executions/execution-usage";
import type { UsageColumns } from "@server/lib/executions/execution-usage";
import type { ModelProviderResolveOperation } from "@server/lib/model-providers/model-provider-resolve.operation";
import { and, eq } from "drizzle-orm";

import type { TaskService } from "./task.service";

const maxConsecutiveFailures = 3;

type Target =
  | { taskId: string }
  | { automationId: string; resources: EventResource[] };

type AgentSnapshot = Pick<
  ExecutionSelect,
  "agentId" | "modelProviderId" | "model" | "effort" | "harness"
>;

type Interruption =
  | { outcome: "failed"; error: string }
  | { outcome: "stopped"; stoppedById: string };

interface Change {
  tx: Transaction;
  task: TaskSelect;
  now: Date;
  afterCommit: (() => Promise<void>)[];
}

const later = (date: Date, duration: number) =>
  new Date(date.getTime() + duration);

const waitingEvents = (taskId: string) =>
  and(eq(taskEventTable.taskId, taskId), eq(taskEventTable.state, "pending"));

const heldEvents = (executionId: string) =>
  and(
    eq(taskEventTable.executionId, executionId),
    eq(taskEventTable.state, "delivered")
  );

export function taskLifecycle({
  db,
  clock,
  executionContext,
  taskService,
  effectService,
  executionDispatchService,
  modelProviderResolveOperation,
}: {
  db: Db;
  clock: Clock;
  executionContext: Pick<ExecutionContext, "waitUntil">;
  taskService: TaskService;
  effectService: EffectService;
  executionDispatchService: ExecutionDispatchService;
  modelProviderResolveOperation: ModelProviderResolveOperation;
}) {
  async function accept(target: Target, event: PreparedEvent) {
    return await inTask(target, async (change) => {
      const received = await change.tx
        .insert(taskEventTable)
        .values({
          taskId: change.task.id,
          eventId: event.id,
          receivedAt: change.now,
          notification: {
            type: event.type,
            data: event.data,
            author: event.author,
            authored: event.authored,
          },
        })
        .onConflictDoNothing()
        .returning();

      if (received.length > 0 && !(await activeExecution(change))) {
        await queue(change);
      }

      return change.task.id;
    });
  }

  async function claim(
    known: ExecutionSelect,
    tokenHash: string,
    agent: AgentSnapshot
  ) {
    return await inExecution(known, async (execution, change) => {
      if (execution.outcome || execution.startedAt) {
        return { claimed: false as const, outcome: execution.outcome };
      }

      await change.tx
        .update(executionTable)
        .set({
          tokenHash,
          ...agent,
          startedAt: change.now,
          leaseExpiresAt: later(change.now, leaseDuration),
        })
        .where(eq(executionTable.id, execution.id));

      await setTask(change, { state: "running" });

      return { claimed: true as const };
    });
  }

  async function pull(
    known: ExecutionSelect,
    request: ExecutionPullRequestDto
  ) {
    const usage = await usageOf(known, request);

    return await inExecution(known, async (execution, change) => {
      if (execution.outcome) {
        return { attempt: execution.outcome };
      }

      await renewLease(change, execution, usage);

      return {
        attempt: "running" as const,
        events: await takeWaitingEvents(change, execution, { midTurn: true }),
      };
    });
  }

  async function endTurn(
    known: ExecutionSelect,
    request: ExecutionPullRequestDto
  ) {
    const usage = await usageOf(known, request);

    return await inExecution(known, async (execution, change) => {
      if (execution.outcome) {
        return { attempt: execution.outcome };
      }

      await renewLease(change, execution, usage);

      await change.tx
        .update(taskEventTable)
        .set({ state: "acknowledged" })
        .where(heldEvents(execution.id));

      const events = await takeWaitingEvents(change, execution, {
        midTurn: false,
      });

      if (events.length > 0) {
        return { attempt: "running" as const, events };
      }

      await change.tx
        .update(executionTable)
        .set({ outcome: "succeeded", endedAt: change.now })
        .where(eq(executionTable.id, execution.id));

      await setTask(change, { state: "idle", consecutiveFailures: 0 });

      return { attempt: "succeeded" as const };
    });
  }

  async function fail(
    known: ExecutionSelect,
    { error }: ExecutionFailRequestDto
  ) {
    return await inExecution(known, async (execution, change) => {
      if (execution.outcome) {
        return { attempt: execution.outcome };
      }

      await failExecution(change, execution, error);

      return { attempt: "failed" as const };
    });
  }

  async function stop(taskId: string, userId: string) {
    await inTask({ taskId }, async (change) => {
      const execution = await activeExecution(change);

      if (execution) {
        await interrupt(change, execution, {
          outcome: "stopped",
          stoppedById: userId,
        });
      } else if (change.task.state !== "blocked") {
        return;
      }

      await setTask(change, { state: "stopped" });
    });
  }

  async function expire() {
    const overdue = await db.query.executionTable.findMany({
      where: { outcome: { isNull: true }, leaseExpiresAt: { lt: clock.now } },
    });

    await Promise.all(
      overdue.map(
        async (known) =>
          await inExecution(known, async (execution, change) => {
            if (execution.outcome || execution.leaseExpiresAt >= change.now) {
              return;
            }

            await failExecution(
              change,
              execution,
              execution.startedAt
                ? "The runner stopped responding"
                : `No runner claimed the execution within ${claimTimeout / 60_000} minutes`
            );
          })
      )
    );
  }

  async function queue(change: Change) {
    const { tx, task, now, afterCommit } = change;

    const automation = await tx.query.automationTable.findFirst({
      columns: { dispatcher: true },
      with: { ciRepository: { columns: { path: true } } },
      where: { id: task.automationId },
    });

    const [execution] = await tx
      .insert(executionTable)
      .values({
        taskId: task.id,
        dispatcher: automation!.dispatcher,
        queuedAt: now,
        leaseExpiresAt: later(now, claimTimeout),
      })
      .returning();

    await setTask(change, { state: "queued" });

    afterCommit.push(
      async () =>
        await executionDispatchService.dispatch(
          execution!,
          automation!.ciRepository
        )
    );
  }

  async function renewLease(
    { tx, now }: Change,
    execution: ExecutionSelect,
    usage?: UsageColumns
  ) {
    await tx
      .update(executionTable)
      .set({ ...usage, leaseExpiresAt: later(now, leaseDuration) })
      .where(eq(executionTable.id, execution.id));
  }

  async function takeWaitingEvents(
    { tx, task, now }: Change,
    execution: ExecutionSelect,
    { midTurn }: { midTurn: boolean }
  ) {
    const waiting = await tx
      .select()
      .from(taskEventTable)
      .where(waitingEvents(task.id))
      .orderBy(taskEventTable.receivedAt);

    const taken: EventNotificationData[] = [];

    for (const { eventId, receivedAt, notification } of waiting) {
      const { type, data, authored } = notification;

      const author =
        notification.author ?? (await effectService.author(authored, tx));

      const row = and(
        eq(taskEventTable.taskId, task.id),
        eq(taskEventTable.eventId, eventId)
      );

      if (author?.automationId === task.automationId) {
        await tx.delete(taskEventTable).where(row);
        continue;
      }

      const effectMayFollow =
        midTurn && authored && !author && later(receivedAt, pullInterval) > now;

      if (effectMayFollow) {
        continue;
      }

      await tx
        .update(taskEventTable)
        .set({
          state: "delivered",
          executionId: execution.id,
          notification: { ...notification, author },
        })
        .where(row);

      taken.push({ type, data, author });
    }

    return taken;
  }

  async function interrupt(
    { tx, now, afterCommit }: Change,
    execution: ExecutionSelect,
    interruption: Interruption
  ) {
    await tx
      .update(executionTable)
      .set({ ...interruption, endedAt: now })
      .where(eq(executionTable.id, execution.id));

    await tx
      .update(taskEventTable)
      .set({ state: "pending", executionId: null })
      .where(heldEvents(execution.id));

    afterCommit.push(
      async () => await executionDispatchService.release(execution)
    );
  }

  async function failExecution(
    change: Change,
    execution: ExecutionSelect,
    error: string
  ) {
    await interrupt(change, execution, { outcome: "failed", error });

    const consecutiveFailures = change.task.consecutiveFailures + 1;
    await setTask(change, { consecutiveFailures });

    const waiting = await change.tx.$count(
      taskEventTable,
      waitingEvents(change.task.id)
    );

    if (waiting === 0) {
      await setTask(change, { state: "idle" });
    } else if (consecutiveFailures >= maxConsecutiveFailures) {
      await setTask(change, { state: "blocked" });
    } else {
      await queue(change);
    }
  }

  async function setTask(
    { tx, task, now }: Change,
    values: Partial<Pick<TaskSelect, "state" | "consecutiveFailures">>
  ) {
    const stateChanges = values.state && values.state !== task.state;

    await tx
      .update(taskTable)
      .set({
        ...values,
        stateChangedAt: stateChanges ? now : undefined,
      })
      .where(eq(taskTable.id, task.id));
  }

  async function activeExecution({ tx, task }: Change) {
    return await tx.query.executionTable.findFirst({
      where: { taskId: task.id, outcome: { isNull: true } },
    });
  }

  async function usageOf(
    execution: ExecutionSelect,
    { usage }: ExecutionPullRequestDto
  ) {
    return usage && !execution.outcome
      ? await usageColumns(modelProviderResolveOperation, execution, usage)
      : undefined;
  }

  async function inTask<Result>(
    target: Target,
    run: (change: Change) => Promise<Result>
  ) {
    const afterCommit: Change["afterCommit"] = [];

    const result = await db.transaction(async (tx) => {
      const taskId =
        "taskId" in target
          ? target.taskId
          : await taskService.createTask(
              tx,
              target.automationId,
              target.resources,
              clock.now
            );

      const [task] = await tx
        .select()
        .from(taskTable)
        .where(eq(taskTable.id, taskId))
        .for("update");

      if (!task) {
        throw notFound("TASK_NOT_FOUND");
      }

      return await run({ tx, task, now: clock.now, afterCommit });
    });

    for (const call of afterCommit) {
      executionContext.waitUntil(call());
    }

    return result;
  }

  async function inExecution<Result>(
    known: ExecutionSelect,
    run: (execution: ExecutionSelect, change: Change) => Promise<Result>
  ) {
    return await inTask({ taskId: known.taskId }, async (change) => {
      const execution = await change.tx.query.executionTable.findFirst({
        where: { id: known.id },
      });

      return await run(execution!, change);
    });
  }

  return { accept, claim, pull, endTurn, fail, stop, expire };
}

export type TaskLifecycle = ReturnType<typeof taskLifecycle>;
