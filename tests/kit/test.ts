import { test as base } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { instanceUrl, readInstance } from "@scripts/instance";
import type { Instance } from "@scripts/instance";
import { signInAuth } from "@scripts/sign-in-auth";
import { relations } from "@server/lib/db";
import type { Db } from "@server/lib/db";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";

import { serverClock } from "./clock";
import { truncate } from "./database";
import { userRow } from "./factories/user";
import { github } from "./github";
import { gitlab } from "./gitlab";
import { gitlabApi } from "./gitlab-api";
import { inserter } from "./insert";
import { jira } from "./jira";
import { jiraApi } from "./jira-api";
import { mcp } from "./mcp";
import { oidc } from "./oidc";
import { startRemoteMcpServer } from "./remote-mcp-server";
import { startRemoteModelProvider } from "./remote-model-provider";

export type TestDb = Db & { $client: Pool };

export const test = base.extend<{
  instance: Instance;
  db: TestDb;
  insert: ReturnType<typeof inserter>;
  clock: ReturnType<typeof serverClock>;
  github: ReturnType<typeof github>;
  gitlab: ReturnType<typeof gitlab>;
  gitlabApi: ReturnType<typeof gitlabApi>;
  jira: ReturnType<typeof jira>;
  jiraApi: ReturnType<typeof jiraApi>;
  oidc: ReturnType<typeof oidc>;
  mcp: ReturnType<typeof mcp>;
  remoteMcpServer: Awaited<ReturnType<typeof startRemoteMcpServer>>;
  remoteModelProvider: Awaited<ReturnType<typeof startRemoteModelProvider>>;
  outsider: APIRequestContext;
}>({
  // oxlint-disable-next-line eslint/no-empty-pattern Playwright reads a fixture's dependencies from its destructuring pattern.
  instance: async ({}, use) => {
    await use(readInstance(process.env.YAPIR_INSTANCE_ID!));
  },
  baseURL: async ({ instance }, use) => {
    await use(instanceUrl(instance));
  },
  db: async ({ instance }, use) => {
    const db = drizzle(instance.env.DATABASE_URL!, { relations });
    await truncate(db);
    await use(db);
    await db.$client.end();
  },
  insert: async ({ db }, use) => {
    await use(inserter(db));
  },
  // The server's time, fixed at the start of each test.
  clock: async ({ request }, use) => {
    const clock = serverClock(request);
    await clock.set(new Date("2026-09-01T10:00:00Z"));
    await use(clock);
    await clock.release();
  },
  github: async ({ db, request }, use) => {
    await use(github(db, request));
  },
  gitlab: async ({ request }, use) => {
    await use(gitlab(request));
  },
  gitlabApi: async ({ instance }, use) => {
    await use(gitlabApi(instance.env.GITLAB_API_URL!));
  },
  jira: async ({ request }, use) => {
    await use(jira(request));
  },
  jiraApi: async ({ instance }, use) => {
    const gateway = jiraApi(instance.env.JIRA_API_URL!);
    await gateway.reset();
    await use(gateway);
  },
  oidc: async ({ instance }, use) => {
    const identityProvider = oidc(instance.env.OIDC_DISCOVERY_URL!);
    await identityProvider.reset();
    await use(identityProvider);
  },
  mcp: async ({ baseURL }, use) => {
    await use(mcp(baseURL!));
  },
  // oxlint-disable-next-line eslint/no-empty-pattern Playwright reads a fixture's dependencies from its destructuring pattern.
  remoteMcpServer: async ({}, use) => {
    const server = await startRemoteMcpServer();
    await use(server);
    await server.close();
  },
  // oxlint-disable-next-line eslint/no-empty-pattern Playwright reads a fixture's dependencies from its destructuring pattern.
  remoteModelProvider: async ({}, use) => {
    const server = await startRemoteModelProvider();
    await use(server);
    await server.close();
  },
  outsider: async ({ browser, db, insert, instance }, use) => {
    const user = await insert(userRow, {
      id: "01960000-0000-7000-8000-000000000002",
      name: "Uma Outsider",
      email: "uma@yapir.test",
      role: "user",
    });

    const auth = await signInAuth(db, instance.env);

    const context = await browser.newContext();
    await context.addCookies(await auth.getCookies({ userId: user.id }));

    await use(context.request);
    await context.close();
  },
  page: async ({ page, db, insert, instance }, use) => {
    const admin = await insert(userRow);
    const auth = await signInAuth(db, instance.env);
    await page
      .context()
      .addCookies(await auth.getCookies({ userId: admin.id }));
    await use(page);
  },
});

export { expect } from "@playwright/test";
