import type { AttemptState } from "@server/lib/executions/execution.dto";
import { Status } from "@web/components/ui/status";
import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleStop,
  CircleX,
} from "lucide-react";
import type { ComponentProps } from "react";

export const executionStates = {
  queued: { label: "Queued", icon: CircleDashed, tone: "muted" },
  running: { label: "Running", icon: CircleDot, tone: "info" },
  succeeded: { label: "Succeeded", icon: CircleCheck, tone: "success" },
  failed: { label: "Failed", icon: CircleX, tone: "destructive" },
  stopped: { label: "Stopped", icon: CircleStop, tone: "muted" },
} as const;

export function ExecutionState({
  state,
  children = executionStates[state].label,
  ...props
}: Omit<ComponentProps<typeof Status>, "tone" | "live"> & {
  state: AttemptState;
}) {
  const { icon: Icon, tone } = executionStates[state];

  return (
    <Status tone={tone} live={state === "running"} {...props}>
      <Icon aria-hidden="true" />
      <span>{children}</span>
    </Status>
  );
}
