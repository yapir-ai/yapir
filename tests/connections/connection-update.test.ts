import { githubConnectionRow } from "@test/kit/factories/github-connection";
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
