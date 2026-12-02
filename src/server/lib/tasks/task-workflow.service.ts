import type { Clock } from "@server/lib/clock/clock";
import type { Db, Transaction } from "@server/lib/db";
import {
  automationTable,
  executionTable,
  taskEventTable,
  taskTable,
} from "@server/lib/db/schema";
import type { ExecutionSelect } from "@server/lib/db/schema";
import { notFound } from "@server/lib/errors/error.factory";
import type { ExecutionDispatchActivity } from "@server/lib/executions/execution-dispatch.activity";
import type { ExecutionReleaseActivity } from "@server/lib/executions/execution-release.activity";
import type { Execution } from "@server/lib/executions/execution.workflow";
import { and, eq, inArray, isNull, lt, or } from "drizzle-orm";

import { Task } from "./task.workflow";
import type { Effect } from "./task.workflow";

type Work<T> = (task: Task, tx: Transaction) => T | Promise<T>;

// Finds the ID of the task, or creates the task, in the transaction.
type FindTask = (tx: Transaction) => string | Promise<string>;

// A Task and its Executions change under the lock of the task row, one change at a time.
export function taskWorkflowService({
  db,
  clock,
  executionContext,
  executionDispatchActivity,
  executionReleaseActivity,
}: {
  db: Db;
  clock: Clock;
  executionContext: Pick<ExecutionContext, "waitUntil">;
  executionDispatchActivity: ExecutionDispatchActivity;
  executionReleaseActivity: ExecutionReleaseActivity;
}) {
  async function load(tx: Transaction, taskId: string, executionId?: string) {
    const [locked] = await tx
      .select({ task: taskTable, dispatcher: automationTable.dispatcher })
      .from(taskTable)
      .innerJoin(
        automationTable,
        eq(automationTable.id, taskTable.automationId)
      )
      .where(eq(taskTable.id, taskId))
      .for("update", { of: taskTable });

    if (!locked) {
      throw notFound("TASK_NOT_FOUND");
    }

    const executions = await tx
      .select()
      .from(executionTable)
      .where(
        and(
          eq(executionTable.taskId, taskId),
          or(
            isNull(executionTable.outcome),
            executionId ? eq(executionTable.id, executionId) : undefined
          )
        )
      );

    const events = await tx
      .select({
        eventId: taskEventTable.eventId,
        state: taskEventTable.state,
        executionId: taskEventTable.executionId,
      })
      .from(taskEventTable)
      .where(
        and(
          eq(taskEventTable.taskId, taskId),
          inArray(taskEventTable.state, ["pending", "delivered"])
        )
      );

    return new Task({
      row: locked.task,
      dispatcher: locked.dispatcher,
      events,
      executions,
      now: clock.now,
    });
  }

  async function save(tx: Transaction, task: Task) {
    for (const { row } of task.executions) {
      await tx
        .insert(executionTable)
        .values(row)
        .onConflictDoUpdate({ target: executionTable.id, set: row });
    }

    for (const { eventId, state, executionId } of task.events) {
      await tx
        .update(taskEventTable)
        .set({ state, executionId })
        .where(
          and(
            eq(taskEventTable.taskId, task.row.id),
            eq(taskEventTable.eventId, eventId)
          )
        );
    }

    await tx
      .update(taskTable)
      .set({ ...task.row, activeExecutionId: task.execution?.row.id ?? null })
      .where(eq(taskTable.id, task.row.id));
  }

  const perform = async ({ kind, execution: { row } }: Effect) =>
    kind === "dispatch"
      ? await executionDispatchActivity.execute(
          row.id,
          row.taskId,
          row.dispatcher
        )
      : await executionReleaseActivity.execute(row.id, row.dispatcher);

  async function change<T>(
    findTask: FindTask,
    executionId: string | undefined,
    work: Work<T>
  ) {
    const { result, effects } = await db.transaction(async (tx) => {
      const task = await load(tx, await findTask(tx), executionId);
      const done = await work(task, tx);
      await save(tx, task);

      return { result: done, effects: task.effects };
    });

    for (const effect of effects) {
      executionContext.waitUntil(perform(effect));
    }

    return result;
  }

  const update = async <T>(taskId: string, work: Work<T>) =>
    await change(() => taskId, undefined, work);

  const upsert = async <T>(findOrCreate: FindTask, work: Work<T>) =>
    await change(findOrCreate, undefined, work);

  const updateExecution = async <T>(
    { id, taskId }: Pick<ExecutionSelect, "id" | "taskId">,
    work: (execution: Execution) => T
  ) =>
    await change(
      () => taskId,
      id,
      (task) =>
        work(task.executions.find((execution) => execution.row.id === id)!)
    );

  async function expireLeases() {
    const expired = await db
      .select({ id: executionTable.id, taskId: executionTable.taskId })
      .from(executionTable)
      .where(
        and(
          isNull(executionTable.outcome),
          lt(executionTable.leaseExpiresAt, clock.now)
        )
      );

    await Promise.all(
      expired.map(
        async (execution) =>
          await updateExecution(execution, (each) => {
            each.expire();
          })
      )
    );
  }

  return { update, upsert, updateExecution, expireLeases };
}

export type TaskWorkflowService = ReturnType<typeof taskWorkflowService>;
