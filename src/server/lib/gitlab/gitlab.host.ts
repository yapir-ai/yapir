import { Gitlab } from "@gitbeaker/rest";
import type { ConnectionOf } from "@server/lib/connections/connection.dto";
import type { Db } from "@server/lib/db";
import type { EffectService } from "@server/lib/effects/effect.service";
import type { ApiEnv } from "@server/lib/env";
import type { GitHost } from "@server/lib/git/git-host";
import type { TaskService } from "@server/lib/tasks/task.service";

import { gitlabCiDispatcher } from "./gitlab-ci.dispatcher";
import { gitlabReference } from "./gitlab-event";
import { gitlabWebhookDispatch } from "./gitlab-webhook-dispatch";
import {
  gitlabCapabilities,
  gitlabPushCapability,
} from "./gitlab.capabilities";
import { gitlabApiUrl, gitlabService } from "./gitlab.service";

export function gitlabHost(
  connection: ConnectionOf<"gitlab">,
  {
    db,
    env,
    effectService,
    taskService,
  }: {
    db: Db;
    env: ApiEnv;
    effectService: EffectService;
    taskService: TaskService;
  }
): GitHost {
  const services = {
    db,
    effectService,
    taskService,
    host: new URL(connection.url).hostname,
    gitlab: new Gitlab({
      host: gitlabApiUrl(connection, env),
      token: connection.token,
    }),
    gitlabService: gitlabService(connection, env),
  };

  return {
    provider: "gitlab",
    capabilities: gitlabCapabilities(services),
    dispatchers: [
      gitlabCiDispatcher({
        env,
        gitlab: services.gitlab,
        url: new URL(connection.url).origin,
      }),
    ],
    pushCapability: gitlabPushCapability,
    credential: () => ({ username: "oauth2", password: connection.token }),
    pushedCommit: ({ host, path }, sha) => ({
      reference: gitlabReference(host, "commit", sha),
      url: `https://${host}/${path}/-/commit/${sha}`,
    }),
    receiveWebhook: async (request, { eventProcessOperation }) => {
      await gitlabWebhookDispatch(connection, {
        ...services,
        eventProcessOperation,
      }).execute(request);
    },
  };
}
