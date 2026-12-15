import { githubConnectionRow } from "@test/kit/factories/github-connection";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { expect, test } from "@test/kit/test";

test("replaces a secret of a Connection and keeps its other fields", async ({
  page,
  db,
  insert,
}) => {
  const connection = await insert(githubConnectionRow);
  const webhookSecret = "replaced-webhook-secret";

  await page.goto(`/connections/${connection.id}`);
  await page.getByLabel("Webhook secret").fill(webhookSecret);
  await page.getByRole("button", { name: "Save connection" }).click();

  await expect
    .poll(
      async () =>
        await db.query.connectionTable.findFirst({
          where: { id: connection.id },
        })
    )
    .toEqual({
      ...connection,
      secrets: JSON.stringify({
        privateKey: "github-private-key",
        webhookSecret,
      }),
    });
});

test("refuses the URL of another connected Jira site", async ({
  page,
  db,
  insert,
}) => {
  const [tima, itewa] = await insert(jiraConnectionRow, [
    {},
    {
      id: "01960000-0000-7000-8000-000000000812",
      settings: { url: "https://itewa.atlassian.net", cloudId: "cloud-itewa" },
    },
  ]);

  const response = await page.request.patch(`/api/connections/${itewa.id}`, {
    data: { url: "https://tima.atlassian.net/" },
  });

  expect(response.status()).toBe(409);
  expect(await response.json()).toEqual({
    title: "CONNECTION_EXISTS",
    status: 409,
    detail:
      "This connection already exists: one GitHub, one GitLab, and one Jira connection per site",
  });
  expect(
    await db.query.connectionTable.findMany({ orderBy: { id: "asc" } })
  ).toEqual([tima, itewa]);
});
