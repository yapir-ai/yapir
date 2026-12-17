import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { Alert, AlertDescription, AlertTitle } from "@web/components/ui/alert";
import { Link } from "@web/components/ui/link";
import { TriangleAlert } from "lucide-react";

import { projectInfoQuery } from "./project.queries";

export function JiraSiteWarning({
  projectId,
  consequence,
}: {
  projectId: string;
  consequence: string;
}) {
  const { data: project } = useLiveSuspenseQuery(projectInfoQuery(projectId));

  return (
    project?.jiraConnectionId === null && (
      <Alert>
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>This project has no Jira site</AlertTitle>
        <AlertDescription>
          {consequence} A Project Admin selects the site in the{" "}
          <Link to="/projects/$projectId/settings" params={{ projectId }}>
            project settings
          </Link>
          .
        </AlertDescription>
      </Alert>
    )
  );
}
