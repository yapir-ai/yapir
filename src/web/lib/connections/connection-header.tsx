import type { ConnectionType } from "@server/lib/connections/connection.dto";
import { Markdown } from "@web/components/markdown";
import { PageHeader } from "@web/components/ui/page";
import { ProviderIcon } from "@web/components/ui/provider-icon";

import { ConnectionStatus } from "./connection-status";

export function ConnectionHeader({
  type,
  title,
  connected,
  guide,
}: {
  type: ConnectionType;
  title: string;
  connected: boolean;
  guide: string;
}) {
  return (
    <PageHeader
      title={title}
      icon={<ProviderIcon provider={type} />}
      badge={<ConnectionStatus connected={connected} />}
      description={<Markdown mode="static">{guide}</Markdown>}
    />
  );
}
