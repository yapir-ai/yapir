import { isOrganizationAdmin } from "@server/lib/auth/access";
import { createFileRoute } from "@tanstack/react-router";
import {
  needsAttentionQuery,
  runningNowQuery,
} from "@web/lib/activity/activity.queries";
import { agentListQuery } from "@web/lib/agents/agent.queries";
import { apiKeyListQuery } from "@web/lib/api-keys/api-key.queries";
import { connectionListQuery } from "@web/lib/connections/connection.queries";
import { defaultsQuery } from "@web/lib/defaults/defaults.queries";
import { loadHomeContent } from "@web/lib/home/home-registry";
import { preloadCostSummary } from "@web/lib/metrics/metrics.queries";
import { modelProviderListQuery } from "@web/lib/model-providers/model-provider.queries";
import { projectListQuery } from "@web/lib/projects/project.queries";

let homeLoaded = false;

export const Route = createFileRoute("/")({
  loader: async ({ context: { dbClient, session } }) => {
    if (homeLoaded) {
      return;
    }

    await Promise.all([
      loadHomeContent(),
      preloadCostSummary(dbClient, {}, "projectId"),
      dbClient.preloadLiveQuery(needsAttentionQuery()),
      dbClient.preloadLiveQuery(runningNowQuery()),
      dbClient.preloadLiveQuery(defaultsQuery()),
      dbClient.preloadLiveQuery(apiKeyListQuery),
      ...(isOrganizationAdmin(session.user)
        ? [
            dbClient.preloadLiveQuery(modelProviderListQuery()),
            dbClient.preloadLiveQuery(connectionListQuery),
            dbClient.preloadLiveQuery(projectListQuery()),
            dbClient.preloadLiveQuery(agentListQuery()),
          ]
        : []),
    ]);

    homeLoaded = true;
  },
  staticData: {
    breadcrumb: "Home",
    description:
      "Home: the remaining setup step, the prompt that connects a coding agent, a prompt to the Assistant, the cost of the last 30 days by project, and the running and failed tasks across projects.",
  },
  component: HomeRoutePlaceholder,
});

function HomeRoutePlaceholder() {
  return null;
}
