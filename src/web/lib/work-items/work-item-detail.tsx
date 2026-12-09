import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@web/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@web/components/ui/card";
import { CodeBlock, CodeBlockContent } from "@web/components/ui/code-block";
import { Link as TextLink } from "@web/components/ui/link";
import { Properties } from "@web/components/ui/properties";
import { RelativeTime } from "@web/components/ui/relative-time";
import { Status } from "@web/components/ui/status";
import {
  Timeline,
  TimelineItem,
  TimelineLabel,
} from "@web/components/ui/timeline";
import { AgentIcon } from "@web/lib/agents/agent-icon";
import { useProjectAccess } from "@web/lib/project-members/use-project-access";
import type { Repository } from "@web/lib/repositories/repository.collection";
import { TaskResource } from "@web/lib/tasks/task-resource";
import { TaskState } from "@web/lib/tasks/task-state";
import { TaskStopButton } from "@web/lib/tasks/task-stop-button";
import { X } from "lucide-react";
import { Suspense } from "react";

import type { WorkItem } from "./work-item.collection";
import {
  factVerb,
  resourceIcons,
  resourceStates,
  workItemFacts,
  workItemTitle,
} from "./work-item.presentation";
import { workItemTaskListQuery } from "./work-item.queries";

export function WorkItemDetail({
  projectId,
  item,
  repositories,
}: {
  projectId: string;
  item: WorkItem;
  repositories: Repository[];
}) {
  const Icon = resourceIcons[item.root.type][item.root.state];
  const facts = workItemFacts(item);

  return (
    <Card role="region" aria-label={workItemTitle(item)}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {workItemTitle(item)}
        </CardTitle>
        <CardDescription>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Status tone="muted">
              <Icon aria-hidden="true" />
              {resourceStates[item.root.state]}
            </Status>
            {[item.root, ...item.changeRequests].map((resource) => {
              const repository = repositories.find(
                ({ id }) => id === resource.repositoryId
              );

              return (
                <TaskResource
                  key={resource.id}
                  provider={repository?.provider ?? ""}
                  host={repository?.host ?? ""}
                  label={resource.label}
                  url={resource.url}
                  variant="muted"
                />
              );
            })}
          </div>
        </CardDescription>
        <CardAction>
          <Link
            to="/projects/$projectId"
            params={{ projectId }}
            resetScroll={false}
            aria-label="Close"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <X />
          </Link>
        </CardAction>
      </CardHeader>
      {facts.length > 0 && (
        <CardContent>
          <Timeline aria-label="History">
            {facts.map((fact) => (
              <TimelineItem
                key={`${fact.resource.id}:${fact.at}:${fact.type}:${fact.actor?.name}`}
                variant="outline"
                time={<RelativeTime date={fact.at} />}
              >
                <span>
                  <TimelineLabel>
                    {fact.actor?.agentId ? (
                      <TextLink
                        to="/agents/$agentId"
                        params={{ agentId: fact.actor.agentId }}
                      >
                        {fact.actor.name}
                      </TextLink>
                    ) : (
                      (fact.actor?.name ?? "Someone")
                    )}
                  </TimelineLabel>{" "}
                  {factVerb(fact)} {fact.resource.label}
                </span>
              </TimelineItem>
            ))}
          </Timeline>
        </CardContent>
      )}
      <CardFooter>
        <Suspense>
          <WorkItemTasks projectId={projectId} taskIds={item.taskIds} />
        </Suspense>
      </CardFooter>
    </Card>
  );
}

function WorkItemTasks({
  projectId,
  taskIds,
}: {
  projectId: string;
  taskIds: string[];
}) {
  const { data: rows } = useLiveSuspenseQuery(
    workItemTaskListQuery(projectId, taskIds)
  );

  const canWrite = useProjectAccess("write", projectId);

  return (
    <Properties title="Yapir tasks" className="min-w-0 flex-1">
      <ul className="grid gap-1.5">
        {rows.map(({ task, execution, automation, agent }) => (
          <li key={task.id} className="grid gap-1.5">
            <div className="flex items-center gap-2">
              {agent && <AgentIcon agent={agent} size="xs" />}
              <TextLink
                variant="muted"
                to="/projects/$projectId/tasks/$taskId"
                params={{ projectId, taskId: task.id }}
              >
                {automation?.name ?? "Automation unavailable"}
              </TextLink>
              <TaskState state={task.state} />
              {task.state === "blocked" && canWrite && (
                <span className="ml-auto">
                  <TaskStopButton taskId={task.id}>Dismiss</TaskStopButton>
                </span>
              )}
            </div>
            {task.state === "blocked" && execution?.error && (
              <CodeBlock variant="destructive" size="sm">
                <CodeBlockContent wrap>{execution.error}</CodeBlockContent>
              </CodeBlock>
            )}
          </li>
        ))}
      </ul>
    </Properties>
  );
}
