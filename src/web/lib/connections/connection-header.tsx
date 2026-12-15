import type { ConnectionType } from "@server/lib/connections/connection.dto";
import { Markdown } from "@web/components/markdown";
import { PageHeader } from "@web/components/ui/page";
import { ProviderIcon } from "@web/components/ui/provider-icon";

import { ConnectionStatus } from "./connection-status";
import { connectionLabels } from "./connection.presentation";

export function ConnectionHeader({
  type,
  connected,
  guide,
}: {
  type: ConnectionType;
  connected: boolean;
  guide: string;
}) {
  return (
    <PageHeader
      title={connectionLabels[type]}
      icon={<ProviderIcon provider={type} />}
      badge={<ConnectionStatus connected={connected} />}
      description={<Markdown mode="static">{guide}</Markdown>}
    />
  );
}
