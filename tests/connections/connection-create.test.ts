import { connectionTable } from "@server/lib/db/schema";
import { githubConnectionRow } from "@test/kit/factories/github-connection";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { expect, test } from "@test/kit/test";

test("connects a second Jira site next to the first one", async ({
  page,
  db,
  insert,
}) => {
  const tima = await insert(jiraConnectionRow);

  await page.goto("/connections");
  await page.getByRole("link", { name: "Add Jira site" }).click();
  await page.getByLabel("URL").fill("https://itewa.atlassian.net/");
  await page.getByLabel("Cloud ID").fill("cloud-itewa");
  await page.getByLabel("API token").fill("itewa-api-token");
  await page.getByLabel("Webhook secret").fill("itewa-webhook-secret");
  await page.getByRole("button", { name: "Connect Jira" }).click();
  await expect(page).toHaveURL(/\/connections\/[\da-f-]{36}$/u);

  const id = new URL(page.url()).pathname.split("/").at(-1)!;

  expect(
    await db.query.connectionTable.findMany({ orderBy: { id: "asc" } })
  ).toEqual([
    tima,
    {
      id,
      type: "jira",
      settings: { url: "https://itewa.atlassian.net", cloudId: "cloud-itewa" },
      secrets: JSON.stringify({
        apiToken: "itewa-api-token",
        webhookSecret: "itewa-webhook-secret",
      }),
    },
  ]);
});

for (const { name, existing, request } of [
  {
    name: "a second GitHub connection",
    existing: githubConnectionRow(),
    request: {
      type: "github",
      appId: 3002,
      installationId: 2002,
      privateKey: "other-private-key",
      webhookSecret: "other-webhook-secret",
    },
  },
  {
    name: "a second connection for a connected Jira site",
    existing: jiraConnectionRow(),
    request: {
      type: "jira",
      url: "https://tima.atlassian.net/",
      cloudId: "other-cloud",
      apiToken: "other-api-token",
      webhookSecret: "other-webhook-secret",
    },
  },
]) {
  test(`refuses ${name}`, async ({ page, db }) => {
    await db.insert(connectionTable).values(existing);

    const response = await page.request.post("/api/connections", {
      data: request,
    });

    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({
      title: "CONNECTION_EXISTS",
      status: 409,
      detail:
        "This connection already exists: one GitHub, one GitLab, and one Jira connection per site",
    });
    expect(await db.query.connectionTable.findMany()).toEqual([existing]);
  });
}
