import { infoQuery, listFilter, query } from "@web/lib/db/query";

import { projectSummariesCollection } from "./project-summary.collection";
import { projectsCollection } from "./project.collection";

export function projectListQuery(search = "", showDeleted = false) {
  const { term, matches } = listFilter(search, showDeleted);

  return {
    queryKey: ["projects", term, showDeleted],
    ...query((q) =>
      q
        .from({ project: projectsCollection })
        .fn.where(({ project }) => matches(project.deletedAt, project.name))
        .orderBy(({ project }) => project.name)
    ),
  };
}

export function projectInfoQuery(projectId: string) {
  return infoQuery(projectsCollection, projectId);
}

export const projectSummaryListQuery = query((q) =>
  q.from({ summary: projectSummariesCollection })
);

export function projectSummaryInfoQuery(projectId: string) {
  return infoQuery(projectSummariesCollection, projectId);
}
