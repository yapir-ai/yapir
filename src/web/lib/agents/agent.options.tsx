import { HarnessNameSchema } from "@server/lib/executions/harness.dto";
import type { HarnessName } from "@server/lib/executions/harness.dto";

import { HarnessIcon } from "./harness-icon";

const harnessLabels: Record<HarnessName, string> = {
  opencode: "OpenCode",
  "claude-code": "Claude Code",
  codex: "Codex",
};

export const harnessOptions = HarnessNameSchema.options.map((value) => ({
  label: harnessLabels[value],
  value,
  icon: <HarnessIcon harness={value} />,
}));

export const harnessDescription = "It runs the agent and its tools.";
