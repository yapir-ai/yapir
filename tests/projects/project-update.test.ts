import { githubConnectionRow } from "@test/kit/factories/github-connection";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
import { projectRow } from "@test/kit/factories/project";
import { expect, test } from "@test/kit/test";

test("links the project to a Jira site, then unlinks it", async ({
  page,
  db,
  insert,
}) => {
  const [, itewa] = await insert(jiraConnectionRow, [
    {},
    {
      id: "01960000-0000-7000-8000-000000000812",
      settings: { url: "https://itewa.atlassian.net", cloudId: "cloud-itewa" },
    },
  ]);

  const project = await insert(projectRow);

  const linked = async () =>
    (await db.query.projectTable.findFirst({ where: { id: project.id } }))
      ?.jiraConnectionId;

  await page.goto(`/projects/${project.id}/settings`);
  await page.getByLabel("Jira site").click();
  await page.getByRole("option", { name: "itewa.atlassian.net" }).click();
  await page.getByRole("button", { name: "Save project" }).click();
  await expect.poll(linked).toBe(itewa.id);

  await page.getByLabel("Jira site").click();
  await page.getByRole("option", { name: "None" }).click();
  await page.getByRole("button", { name: "Save project" }).click();
  await expect.poll(linked).toBeNull();
});

for (const { name, requester, jiraConnectionId, status, title } of [
  {
    name: "a GitHub connection",
    requester: "page",
    jiraConnectionId: githubConnectionRow().id,
    status: 400,
    title: "PROJECT_JIRA_CONNECTION_INVALID",
  },
  {
    name: "an unknown connection",
    requester: "page",
    jiraConnectionId: "01960000-0000-7000-8000-000000000899",
    status: 400,
    title: "PROJECT_JIRA_CONNECTION_INVALID",
  },
  {
    name: "a Jira site, by a user without write access to the project",
    requester: "outsider",
    jiraConnectionId: jiraConnectionRow().id,
    status: 404,
    title: "PROJECT_NOT_FOUND",
  },
] as const) {
  test(`refuses to link the project to ${name}`, async ({
    page,
    outsider,
    db,
    insert,
  }) => {
    await insert(githubConnectionRow);
    await insert(jiraConnectionRow);
    const project = await insert(projectRow);

    const response = await { page: page.request, outsider }[requester].patch(
      `/api/projects/${project.id}`,
      { data: { jiraConnectionId } }
    );

    expect(response.status()).toBe(status);
    expect(await response.json()).toEqual(
      expect.objectContaining({ title, status })
    );
    expect(await db.query.projectTable.findMany()).toEqual([project]);
  });
}
