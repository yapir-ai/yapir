import type { ExecutionSelect, TaskSelect } from "@server/lib/db/schema";
import type { TaskEventState } from "@server/lib/events/task-event.dto";
import type { DispatcherName } from "@server/lib/executions/dispatcher.dto";
import type { ExecutionOutcome } from "@server/lib/executions/execution.dto";
import { Execution } from "@server/lib/executions/execution.workflow";

import type { TaskState } from "./task.dto";

const maxConsecutiveFailures = 3;

export interface TaskEvent {
  eventId: string;
  state: TaskEventState;
  executionId: string | null;
}

export type Effect =
  | { kind: "dispatch"; execution: Execution }
  | { kind: "release"; execution: Execution };

export class Task {
  readonly row: TaskSelect;
  readonly dispatcher: DispatcherName;
  readonly events: TaskEvent[];
  readonly executions: Execution[];
  readonly effects: Effect[] = [];
  readonly now: Date;

  constructor({
    row,
    dispatcher,
    events,
    executions,
    now,
  }: {
    row: TaskSelect;
    dispatcher: DispatcherName;
    events: TaskEvent[];
    executions: ExecutionSelect[];
    now: Date;
  }) {
    this.row = row;
    this.dispatcher = dispatcher;
    this.events = events;
    this.executions = executions.map(
      (execution) => new Execution(this, execution)
    );
    this.now = now;
  }

  get execution() {
    return this.executions.find(({ row }) => row.outcome === null);
  }

  get pending() {
    return this.events.filter(({ state }) => state === "pending");
  }

  receive(eventId: string) {
    this.events.push({ eventId, state: "pending", executionId: null });

    if (!this.execution) {
      this.attempt();
    }
  }

  stop(stoppedById: string) {
    this.execution?.stop(stoppedById);
  }

  executionClaimed() {
    this.become("running");
  }

  executionEnded(outcome: ExecutionOutcome) {
    if (outcome === "succeeded") {
      this.row.consecutiveFailures = 0;
      this.become("idle");

      return;
    }

    if (outcome === "stopped") {
      this.become("stopped");

      return;
    }

    this.row.consecutiveFailures += 1;

    if (this.pending.length === 0) {
      this.become("idle");

      return;
    }

    if (this.row.consecutiveFailures >= maxConsecutiveFailures) {
      this.become("blocked");

      return;
    }

    this.attempt();
  }

  private attempt() {
    this.executions.push(Execution.queue(this));
    this.become("queued");
  }

  private become(state: TaskState) {
    if (state !== this.row.state) {
      this.row.state = state;
      this.row.stateChangedAt = this.now;
    }
  }
}
