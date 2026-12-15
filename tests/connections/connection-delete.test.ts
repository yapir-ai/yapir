import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { projectRow } from "@test/kit/factories/project";
import { expect, test } from "@test/kit/test";

test("deleting a Jira connection unlinks the projects of its site", async ({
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

  const [timaProject, itewaProject] = await insert(projectRow, [
    { name: "tima", jiraConnectionId: tima.id },
    {
      id: "01960000-0000-7000-8000-000000000502",
      name: "itewa",
      jiraConnectionId: itewa.id,
    },
  ]);

  await page.goto(`/connections/${tima.id}`);
  await page.getByRole("button", { name: "Delete connection" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete connection" })
    .click();
  await expect(page).toHaveURL(/\/connections$/u);

  await expect
    .poll(async () => await db.query.connectionTable.findMany())
    .toEqual([itewa]);

  expect(
    await db.query.projectTable.findMany({ orderBy: { id: "asc" } })
  ).toEqual([{ ...timaProject, jiraConnectionId: null }, itewaProject]);
});
