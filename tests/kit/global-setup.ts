import { down, up } from "@scripts/instance";

import { startJiraApi } from "./jira-api";
import { startOidc } from "./oidc";

export default async function globalSetup() {
  const identityProvider = await startOidc();
  const gateway = await startJiraApi();

  const instance = await up({
    seed: false,
    browser: false,
    mode: "test",
    oidcDiscoveryUrl: identityProvider.discoveryUrl,
    jiraApiUrl: gateway.url,
  });

  process.env.YAPIR_INSTANCE_ID = instance.id;
  process.env.ENCRYPTION_KEY = instance.env.ENCRYPTION_KEY!;

  return async () => {
    await down(instance.id);
    await identityProvider.close();
    await gateway.close();
  };
}
