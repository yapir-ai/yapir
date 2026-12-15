import type { ResourceActivityType } from "@server/lib/resources/resource.dto";
import { Status } from "@web/components/ui/status";

import { activityFacts } from "./work-item.presentation";

export function FactIcon({
  type,
  muted,
}: {
  type: ResourceActivityType;
  muted?: boolean;
}) {
  const { icon: Icon, tone } = activityFacts[type];

  return (
    <Status tone={muted ? "muted" : tone}>
      <Icon aria-hidden="true" />
    </Status>
  );
}
