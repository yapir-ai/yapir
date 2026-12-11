import { attemptState } from "@server/lib/executions/execution.dto";
import { inArray, useLiveQuery } from "@tanstack/react-db";
import { ProviderIcon } from "@web/components/ui/provider-icon";
import { RelativeTime } from "@web/components/ui/relative-time";
import { query } from "@web/lib/db/query";
import { ExecutionState } from "@web/lib/executions/execution-state";
import { repositoriesCollection } from "@web/lib/repositories/repository.collection";

import { projectSummaryInfoQuery } from "./project.queries";

function repositoriesByIdQuery(repositoryIds: string[]) {
  return query((q) =>
    q
      .from({ repository: repositoriesCollection })
      .where(({ repository }) => inArray(repository.id, repositoryIds))
      .orderBy(({ repository }) => repository.path)
  );
}

export function ProjectRepositoriesSummary({
  projectId,
}: {
  projectId: string;
}) {
  const { data: summary } = useLiveQuery(projectSummaryInfoQuery(projectId));

  const { data: repositories } = useLiveQuery(
    repositoriesByIdQuery(summary?.repositoryIds ?? [])
  );

  const [first, ...others] = repositories;

  return (
    first && (
      <span className="flex items-center gap-2">
        <ProviderIcon provider={first.provider} />
        {first.path}
        {others.length > 0 && ` +${others.length}`}
      </span>
    )
  );
}

export function ProjectLastExecution({ projectId }: { projectId: string }) {
  const { data: summary } = useLiveQuery(projectSummaryInfoQuery(projectId));
  const execution = summary?.lastExecution;

  return (
    execution && (
      <span className="flex items-center gap-3">
        <ExecutionState state={attemptState(execution)} />
        <RelativeTime date={execution.startedAt ?? execution.queuedAt} />
      </span>
    )
  );
}
