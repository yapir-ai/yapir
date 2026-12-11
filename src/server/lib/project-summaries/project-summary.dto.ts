import type { ExecutionSelect } from "@server/lib/db/schema";
import { toResponseDto as toExecutionResponseDto } from "@server/lib/executions/execution.dto";

export const toResponseDto = (
  project: { id: string; repositories: { id: string }[] },
  lastExecution: ExecutionSelect | undefined
) => ({
  id: project.id,
  repositoryIds: project.repositories.map(({ id }) => id),
  lastExecution: lastExecution ? toExecutionResponseDto(lastExecution) : null,
});
