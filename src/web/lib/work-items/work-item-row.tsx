import type { AgentResponseDto } from "@server/lib/agents/agent.dto";
import { attemptState } from "@server/lib/executions/execution.dto";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemLink,
  ItemMedia,
  ItemTitle,
} from "@web/components/ui/item";
import { RelativeTime } from "@web/components/ui/relative-time";
import type { Automation } from "@web/lib/automations/automation.collection";
import { ActorAvatar } from "@web/lib/events/event-actor";
import {
  ExecutionState,
  executionStates,
} from "@web/lib/executions/execution-state";
import type { Execution } from "@web/lib/executions/execution.collection";
import { TaskState } from "@web/lib/tasks/task-state";
import { TaskStopButton } from "@web/lib/tasks/task-stop-button";
import type { Task } from "@web/lib/tasks/task.presentation";
import { cn } from "cn";
import { Workflow } from "lucide-react";
import type { ReactNode } from "react";

import { FactIcon } from "./work-item-fact-icon";
import type { WorkItem } from "./work-item.collection";
import {
  factSentence,
  resourceIcons,
  workItemFacts,
  workItemReferences,
  workItemTitle,
} from "./work-item.presentation";

interface RowContext {
  projectId: string;
  selected: boolean;
  soleRepositoryId?: string;
}

export function WorkItemActivityRow({
  item,
  active,
  ...context
}: RowContext & {
  item: WorkItem;
  active?: { execution: Execution; agent: Pick<AgentResponseDto, "name"> };
}) {
  const fact = workItemFacts(item).at(-1);
  const state = active && attemptState(active.execution);
  const muted = item.root.state !== "open";

  return (
    <WorkItemRow
      {...context}
      item={item}
      muted={muted}
      actions={<RelativeTime date={item.updatedAt} />}
    >
      {state && (
        <>
          {" · "}
          <ExecutionState state={state} className="align-bottom">
            {active.agent.name} {executionStates[state].label.toLowerCase()}
          </ExecutionState>
        </>
      )}
      {fact && (
        <>
          {" · "}
          <span className="inline-flex items-center gap-2 align-bottom">
            <FactIcon type={fact.type} muted={muted} />
            {fact.actor && <ActorAvatar actor={fact.actor} size="2xs" />}
            {factSentence(fact)}
          </span>
        </>
      )}
    </WorkItemRow>
  );
}

export function BlockedTaskRow({
  task,
  execution,
  automation,
  agent,
  item,
  canWrite,
  ...context
}: RowContext & {
  task: Task;
  execution?: Execution;
  automation?: Pick<Automation, "name">;
  agent?: Pick<AgentResponseDto, "name">;
  item?: WorkItem;
  canWrite: boolean;
}) {
  const failure = (
    <>
      <TaskState state="blocked" className="align-bottom">
        {agent?.name ?? "Agent"} failed
      </TaskState>
      {execution?.error && ` · ${execution.error.split("\n")[0]}`}
    </>
  );

  const actions = (
    <>
      <RelativeTime date={task.stateChangedAt} />
      {canWrite && <TaskStopButton taskId={task.id}>Dismiss</TaskStopButton>}
    </>
  );

  if (item) {
    return (
      <WorkItemRow {...context} item={item} actions={actions}>
        {" · "}
        {failure}
      </WorkItemRow>
    );
  }

  return (
    <Item role="listitem">
      <ItemMedia variant="icon">
        <Workflow aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          <ItemLink
            to="/projects/$projectId/tasks/$taskId"
            params={{ projectId: context.projectId, taskId: task.id }}
          >
            {automation?.name ?? "Automation unavailable"}
          </ItemLink>
        </ItemTitle>
        <ItemDescription>{failure}</ItemDescription>
      </ItemContent>
      <ItemActions>{actions}</ItemActions>
    </Item>
  );
}

function WorkItemRow({
  projectId,
  selected,
  soleRepositoryId,
  item,
  muted,
  actions,
  children,
}: RowContext & {
  item: WorkItem;
  muted?: boolean;
  actions: ReactNode;
  children: ReactNode;
}) {
  const Icon = resourceIcons[item.root.type][item.root.state];
  const { repository } = item.root;

  return (
    <Item variant={selected ? "muted" : "default"} role="listitem">
      <ItemMedia variant="icon">
        <Icon
          aria-hidden="true"
          className={cn(muted && "text-muted-foreground")}
        />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          <ItemLink
            to="/projects/$projectId"
            params={{ projectId }}
            search={{ item: item.id }}
            resetScroll={false}
            className="min-w-0"
          >
            <span
              className={cn(
                "line-clamp-1 break-all",
                muted && "text-muted-foreground font-normal"
              )}
            >
              {workItemTitle(item)}
            </span>
          </ItemLink>
        </ItemTitle>
        <ItemDescription>
          <span>{workItemReferences(item)}</span>
          {repository.id !== soleRepositoryId && ` · ${repository.path}`}
          {children}
        </ItemDescription>
      </ItemContent>
      <ItemActions>{actions}</ItemActions>
    </Item>
  );
}
