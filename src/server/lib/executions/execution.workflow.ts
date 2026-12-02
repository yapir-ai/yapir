import type { ExecutionSelect } from "@server/lib/db/schema";
import type { Task } from "@server/lib/tasks/task.workflow";
import { v7 as uuidv7 } from "uuid";

import { claimTimeout, leaseDuration } from "./execution-lease";
import type { UsageColumns } from "./execution-usage";

type End =
  | { outcome: "succeeded" }
  | { outcome: "failed"; error: string }
  | { outcome: "stopped"; stoppedById: string };

export type AgentSnapshot = Pick<
  ExecutionSelect,
  "agentId" | "modelProviderId" | "model" | "effort" | "harness"
>;

export interface Claim {
  tokenHash: string;
  agent: AgentSnapshot;
}

const later = (date: Date, duration: number) =>
  new Date(date.getTime() + duration);

export class Execution {
  readonly row: ExecutionSelect;
  private readonly task: Task;

  constructor(task: Task, row: ExecutionSelect) {
    this.task = task;
    this.row = row;
  }

  static queue(task: Task) {
    const execution = new Execution(task, {
      id: uuidv7(),
      taskId: task.row.id,
      outcome: null,
      dispatcher: task.dispatcher,
      tokenHash: null,
      leaseExpiresAt: later(task.now, claimTimeout),
      queuedAt: task.now,
      startedAt: null,
      endedAt: null,
      stoppedById: null,
      error: null,
      agentId: null,
      modelProviderId: null,
      model: null,
      effort: null,
      harness: null,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      cost: 0,
    });

    task.effects.push({ kind: "dispatch", execution });

    return execution;
  }

  claim({ tokenHash, agent }: Claim) {
    if (this.row.startedAt || this.row.outcome) {
      return { claimed: false as const, outcome: this.row.outcome };
    }

    Object.assign(this.row, { tokenHash, ...agent, startedAt: this.task.now });
    this.renew();
    this.task.executionClaimed();

    return { claimed: true as const };
  }

  pull(usage?: UsageColumns) {
    if (this.row.outcome) {
      return { end: this.row.outcome };
    }

    this.renew(usage);

    return { events: this.deliver() };
  }

  endTurn(usage?: UsageColumns) {
    if (this.row.outcome) {
      return { end: this.row.outcome };
    }

    this.renew(usage);

    for (const event of this.turn()) {
      event.state = "acknowledged";
    }

    return this.task.pending.length > 0
      ? { events: this.deliver() }
      : { end: this.finish({ outcome: "succeeded" }) };
  }

  fail(error: string) {
    return { end: this.finish({ outcome: "failed", error }) };
  }

  stop(stoppedById: string) {
    this.finish({ outcome: "stopped", stoppedById });
  }

  expire() {
    if (this.row.outcome || this.row.leaseExpiresAt >= this.task.now) {
      return;
    }

    this.finish({ outcome: "failed", error: this.leaseError() });
  }

  private renew(usage?: UsageColumns) {
    Object.assign(this.row, usage, {
      leaseExpiresAt: later(this.task.now, leaseDuration),
    });
  }

  private turn() {
    return this.task.events.filter(
      ({ state, executionId }) =>
        state === "delivered" && executionId === this.row.id
    );
  }

  private deliver() {
    const events = this.task.pending;

    for (const event of events) {
      Object.assign(event, { state: "delivered", executionId: this.row.id });
    }

    return events.map(({ eventId }) => eventId);
  }

  private finish(end: End) {
    if (this.row.outcome) {
      return this.row.outcome;
    }

    Object.assign(this.row, {
      outcome: end.outcome,
      endedAt: this.task.now,
      error: end.outcome === "failed" ? end.error : null,
      stoppedById: end.outcome === "stopped" ? end.stoppedById : null,
    });

    for (const event of this.turn()) {
      Object.assign(event, { state: "pending", executionId: null });
    }

    if (end.outcome !== "succeeded") {
      this.task.effects.push({ kind: "release", execution: this });
    }

    this.task.executionEnded(end.outcome);

    return end.outcome;
  }

  private leaseError() {
    return this.row.startedAt
      ? "The runner stopped responding"
      : `No runner claimed the execution within ${claimTimeout / 60_000} minutes`;
  }
}
