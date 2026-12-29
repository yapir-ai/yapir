import { buttonVariants } from "@web/components/ui/button";
import { PageHeader } from "@web/components/ui/page";
import { ProviderIcon } from "@web/components/ui/provider-icon";
import { RelativeTime } from "@web/components/ui/relative-time";
import { ArrowUpRight } from "lucide-react";

import { TaskState, taskStates } from "./task-state";
import { TaskStopButton } from "./task-stop-button";
import { isActiveTask, taskTitle } from "./task.presentation";
import type { Task } from "./task.presentation";

export function TaskHeader({
  task,
  canWrite,
}: {
  task: Task;
  canWrite: boolean;
}) {
  const { integration, presentation } = task.associations[0]!;

  return (
    <PageHeader
      title={taskTitle(task)}
      badge={
        <TaskState state={task.state} size="lg">
          {taskStates[task.state].label}
          {" · "}
          <RelativeTime date={task.stateChangedAt} />
        </TaskState>
      }
    >
      {presentation.url && (
        <a
          href={presentation.url}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          <ProviderIcon provider={integration} />
          Open {presentation.label}
          <ArrowUpRight aria-hidden="true" />
        </a>
      )}
      {canWrite && isActiveTask(task) && <TaskStopButton taskId={task.id} />}
    </PageHeader>
  );
}
