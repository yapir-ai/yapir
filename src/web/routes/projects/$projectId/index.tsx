import { isOrganizationAdmin } from "@server/lib/auth/access";
import { paginationMaxLimit } from "@server/lib/pagination/pagination.dto";
import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DeletedBadge } from "@web/components/soft-delete-controls";
import { Button, buttonVariants } from "@web/components/ui/button";
import { Code } from "@web/components/ui/code";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@web/components/ui/empty";
import { ItemGroup } from "@web/components/ui/item";
import { Link as TextLink } from "@web/components/ui/link";
import { Page, PageHeader, PageSection } from "@web/components/ui/page";
import { useNow } from "@web/hooks/use-now";
import { runningNowQuery } from "@web/lib/activity/activity.queries";
import { useSessionUser } from "@web/lib/auth/session";
import { automationListQuery } from "@web/lib/automations/automation.queries";
import type { SoftDeleteMetadata } from "@web/lib/db/collection";
import { toastFailure } from "@web/lib/errors";
import { CostSummary, MetricsStrip } from "@web/lib/metrics/metrics-summary";
import { useProjectAccess } from "@web/lib/project-members/use-project-access";
import { projectRepositoryListQuery } from "@web/lib/project-repositories/project-repository.queries";
import { ProjectIcon } from "@web/lib/projects/project-icon";
import { projectsCollection } from "@web/lib/projects/project.collection";
import { projectInfoQuery } from "@web/lib/projects/project.queries";
import { repositoryUrl } from "@web/lib/repositories/repository-url";
import { WorkItemDetail } from "@web/lib/work-items/work-item-detail";
import {
  BlockedTaskRow,
  WorkItemActivityRow,
} from "@web/lib/work-items/work-item-row";
import type { WorkItem } from "@web/lib/work-items/work-item.collection";
import { isRecent } from "@web/lib/work-items/work-item.presentation";
import {
  blockedTaskListQuery,
  workItemListQuery,
} from "@web/lib/work-items/work-item.queries";
import { WorkItemsRouteSearch } from "@web/lib/work-items/work-item.route";
import { GitPullRequestArrow, Trash2, Workflow } from "lucide-react";
import { useState, useTransition } from "react";
import type { ReactNode } from "react";

const openPageSize = 10;

export const Route = createFileRoute("/projects/$projectId/")({
  validateSearch: WorkItemsRouteSearch,
  loader: async ({ context, params }) =>
    await Promise.all([
      context.dbClient.preloadLiveQuery(automationListQuery(params.projectId)),
      context.dbClient.preloadLiveQuery(workItemListQuery(params.projectId)),
      context.dbClient.preloadLiveQuery(blockedTaskListQuery(params.projectId)),
      context.dbClient.preloadLiveQuery(
        runningNowQuery(params.projectId, paginationMaxLimit)
      ),
    ]),
  staticData: {
    description:
      "Home of a project: the cost, the executions, and the change requests and comments of its agents over the last 30 days, the blocked tasks, the open and done work items, and the cost by automation. A work item is an issue or a change request, with the change requests that agents opened for it and what people and agents did on them.",
  },
  component: ProjectHomePage,
});

function ProjectHomePage() {
  const { projectId } = Route.useParams();
  const { data: project } = useLiveSuspenseQuery(projectInfoQuery(projectId));

  if (!project) {
    return null;
  }

  return (
    <Page width="wide">
      <PageHeader
        title={project.name}
        icon={<ProjectIcon project={project} />}
        description={<ProjectRepositories projectId={projectId} />}
        badge={<DeletedBadge deletedAt={project.deletedAt} />}
      />
      {project.deletedAt ? (
        <DeletedProject projectId={projectId} />
      ) : (
        <ProjectContent projectId={projectId} />
      )}
    </Page>
  );
}

function ProjectContent({ projectId }: { projectId: string }) {
  const { data: automations } = useLiveSuspenseQuery(
    automationListQuery(projectId)
  );

  if (automations.length === 0) {
    return <NoAutomations projectId={projectId} />;
  }

  return <ProjectWork projectId={projectId} />;
}

function ProjectRepositories({ projectId }: { projectId: string }) {
  const { data: repositories } = useLiveSuspenseQuery(
    projectRepositoryListQuery(projectId)
  );

  return (
    <span className="flex flex-wrap gap-x-3">
      {repositories.map((repository) => (
        <TextLink
          key={repository.id}
          to={repositoryUrl(repository)}
          target="_blank"
          rel="noreferrer"
          variant="muted"
        >
          <Code>{repository.path}</Code>
        </TextLink>
      ))}
    </span>
  );
}

function ProjectWork({ projectId }: { projectId: string }) {
  const { item: selectedId } = Route.useSearch();
  const now = useNow(false);
  const { data: items } = useLiveSuspenseQuery(workItemListQuery(projectId));

  const { data: blocked } = useLiveSuspenseQuery(
    blockedTaskListQuery(projectId)
  );

  const { data: running } = useLiveSuspenseQuery(
    runningNowQuery(projectId, paginationMaxLimit)
  );

  const { data: repositories } = useLiveSuspenseQuery(
    projectRepositoryListQuery(projectId)
  );

  const canWrite = useProjectAccess("write", projectId);
  const selected = items.find(({ id }) => id === selectedId);

  const itemsByTask = new Map(
    items
      .toReversed()
      .flatMap((item) => item.taskIds.map((taskId) => [taskId, item]))
  );

  const activeByTask = new Map(
    running.flatMap(({ execution, agent }) =>
      agent ? [[execution.taskId, { execution, agent }]] : []
    )
  );

  const attention = blocked.map((row) => ({
    ...row,
    item: itemsByTask.get(row.task.id),
  }));

  const listed = items.filter(
    (item) => !attention.some((row) => row.item === item)
  );

  const open = listed.filter(({ root }) => root.state === "open");
  const done = listed.filter(({ root }) => root.state !== "open");
  const recent = done.filter((item) => isRecent(item.updatedAt, now));

  const activityRow = (item: WorkItem) => (
    <WorkItemActivityRow
      key={item.id}
      projectId={projectId}
      repositories={repositories}
      selected={item === selected}
      item={item}
      active={item.taskIds
        .map((taskId) => activeByTask.get(taskId))
        .find(Boolean)}
    />
  );

  return (
    <div className="grid gap-8">
      <div className="grid max-w-3xl gap-8">
        <MetricsStrip filters={{ projectId }} />
        {items.length === 0 && <NoWorkItems />}
      </div>
      <div
        className={
          selected
            ? "grid grid-cols-[minmax(0,26rem)_minmax(0,1fr)] items-start gap-8"
            : "grid max-w-3xl"
        }
      >
        <div className="grid gap-8">
          {attention.length > 0 && (
            <PageSection title="Needs attention">
              <ItemGroup aria-label="Needs attention">
                {attention.map((row) => (
                  <BlockedTaskRow
                    key={row.task.id}
                    projectId={projectId}
                    repositories={repositories}
                    selected={row.item !== undefined && row.item === selected}
                    canWrite={canWrite}
                    {...row}
                  />
                ))}
              </ItemGroup>
            </PageSection>
          )}
          <WorkItemSection
            title="Open"
            items={open}
            initial={openPageSize}
            more="Show more"
          >
            {activityRow}
          </WorkItemSection>
          <WorkItemSection
            title="Done"
            items={done}
            initial={recent.length}
            more={`Show ${done.length - recent.length} earlier`}
          >
            {activityRow}
          </WorkItemSection>
        </div>
        {selected && (
          <aside className="sticky top-4">
            <WorkItemDetail
              projectId={projectId}
              item={selected}
              repositories={repositories}
            />
          </aside>
        )}
      </div>
      <div className="max-w-3xl">
        <CostSummary filters={{ projectId }} groupBy="automationId" />
      </div>
    </div>
  );
}

function WorkItemSection({
  title,
  items,
  initial,
  more,
  children,
}: {
  title: string;
  items: WorkItem[];
  initial: number;
  more: string;
  children: (item: WorkItem) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, initial);

  if (items.length === 0) {
    return null;
  }

  return (
    <PageSection title={title}>
      {visible.length > 0 && (
        <ItemGroup aria-label={title}>{visible.map(children)}</ItemGroup>
      )}
      {visible.length < items.length && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() => setExpanded(true)}
        >
          {more}
        </Button>
      )}
    </PageSection>
  );
}

function NoWorkItems() {
  return (
    <Empty variant="outline">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <GitPullRequestArrow aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>No work items yet</EmptyTitle>
        <EmptyDescription>
          When an agent of this project works on an issue or opens a change
          request, the issue and its change requests show here, with what people
          and agents do on them.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function DeletedProject({ projectId }: { projectId: string }) {
  const { dbClient } = Route.useRouteContext();
  const isAdmin = isOrganizationAdmin(useSessionUser());
  const [isPending, startMutation] = useTransition();

  function restoreProject() {
    startMutation(async () => {
      await toastFailure(
        dbClient
          .collection(projectsCollection)
          .update(
            projectId,
            { metadata: { intent: "restore" } satisfies SoftDeleteMetadata },
            (draft) => {
              draft.deletedAt = null;
            }
          )
      );
    });
  }

  return (
    <Empty variant="outline">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Trash2 aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Project deleted</EmptyTitle>
        <EmptyDescription>
          Its automations were deleted with it. A restore keeps them deleted.
        </EmptyDescription>
      </EmptyHeader>
      {isAdmin && (
        <EmptyContent>
          <Button disabled={isPending} onClick={restoreProject}>
            Restore project
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

function NoAutomations({ projectId }: { projectId: string }) {
  const canWrite = useProjectAccess("write", projectId);

  return (
    <Empty variant="outline">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Workflow aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>No automations yet</EmptyTitle>
        <EmptyDescription>
          An automation runs an agent when an event matches its triggers.
        </EmptyDescription>
      </EmptyHeader>
      {canWrite && (
        <EmptyContent className="flex-row justify-center">
          <Link
            to="/projects/$projectId/automations"
            params={{ projectId }}
            className={buttonVariants({ variant: "outline" })}
          >
            Start from an agent
          </Link>
          <Link
            to="/projects/$projectId/automations/create"
            params={{ projectId }}
            className={buttonVariants()}
          >
            Create automation
          </Link>
        </EmptyContent>
      )}
    </Empty>
  );
}
