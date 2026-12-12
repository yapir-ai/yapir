import { isOrganizationAdmin } from "@server/lib/auth/access";
import { Page, PageHeader } from "@web/components/ui/page";
import { ExecutionActivity } from "@web/lib/activity/execution-activity";
import { AssistantPrompt } from "@web/lib/assistant/assistant-prompt";
import { useSessionUser } from "@web/lib/auth/session";
import { CostSummary } from "@web/lib/metrics/metrics-summary";

import { CodingAgentOnboarding } from "./coding-agent-onboarding";
import { SetupChecklist } from "./setup-checklist";

export function HomeContent() {
  const user = useSessionUser();

  return (
    <Page>
      <PageHeader title={`${greeting()}, ${user.name.split(" ")[0]}`}>
        <CodingAgentOnboarding />
      </PageHeader>
      {isOrganizationAdmin(user) && <SetupChecklist />}
      <AssistantPrompt />
      <CostSummary filters={{}} groupBy="projectId" />
      <ExecutionActivity />
    </Page>
  );
}

function greeting() {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  return hour < 18 ? "Good afternoon" : "Good evening";
}
