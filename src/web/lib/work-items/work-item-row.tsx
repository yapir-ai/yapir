import type { AgentResponseDto } from "@server/lib/agents/agent.dto";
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
import { Status } from "@web/components/ui/status";
import type { Automation } from "@web/lib/automations/automation.collection";
import type { Execution } from "@web/lib/executions/execution.collection";
import type { Repository } from "@web/lib/repositories/repository.collection";
import { TaskStopButton } from "@web/lib/tasks/task-stop-button";
import type { Task } from "@web/lib/tasks/task.presentation";
import { CircleAlert, CircleDot, Workflow } from "lucide-react";
import type { ReactNode } from "react";

import type { WorkItem } from "./work-item.collection";
import {
  factSummary,
  resourceIcons,
  workItemFacts,
  workItemReferences,
  workItemTime,
  workItemTitle,
} from "./work-item.presentation";

interface RowContext {
  projectId: string;
  repositories: Repository[];
  selected: boolean;
}

export function WorkItemActivityRow({
  item,
  runningAgent,
  ...context
}: RowContext & { item: WorkItem; runningAgent?: string }) {
  const fact = workItemFacts(item).at(-1);

  return (
    <WorkItemRow
      {...context}
      item={item}
      actions={<RelativeTime date={workItemTime(item)} />}
    >
      {fact && <> · {factSummary(fact)}</>}
      {runningAgent && (
        <>
          {" · "}
          <Status tone="info" live className="align-bottom">
            <CircleDot aria-hidden="true" />
            {runningAgent} running
          </Status>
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
      <Status tone="destructive" className="align-bottom">
        <CircleAlert aria-hidden="true" />
        {agent?.name ?? "Agent"} failed
      </Status>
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
    <Item size="lg" role="listitem">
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
  repositories,
  selected,
  item,
  actions,
  children,
}: RowContext & { item: WorkItem; actions: ReactNode; children: ReactNode }) {
  const Icon = resourceIcons[item.root.type][item.root.state];

  const repository = repositories.find(
    ({ id }) => id === item.root.repositoryId
  );

  return (
    <Item size="lg" variant={selected ? "muted" : "default"} role="listitem">
      <ItemMedia variant="icon">
        <Icon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          <ItemLink
            to="/projects/$projectId"
            params={{ projectId }}
            search={{ item: item.id }}
            resetScroll={false}
          >
            {workItemTitle(item)}
          </ItemLink>
        </ItemTitle>
        <ItemDescription>
          {workItemReferences(item)}
          {repository && ` · ${repository.path}`}
          {children}
        </ItemDescription>
      </ItemContent>
      <ItemActions>{actions}</ItemActions>
    </Item>
  );
}
