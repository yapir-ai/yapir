import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { executionRow } from "@test/kit/factories/execution";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import { projectRepositoryRow } from "@test/kit/factories/project-repository";
import { repositoryRow } from "@test/kit/factories/repository";
import { taskRow } from "@test/kit/factories/task";
import type { inserter } from "@test/kit/insert";
import { expect, test } from "@test/kit/test";

async function insertProjects(insert: ReturnType<typeof inserter>) {
  const [shop, empty] = await insert(projectRow, [
    { name: "Shop" },
    { id: "01960000-0000-7000-8000-000000000502", name: "Empty" },
  ]);

  const [api, web] = await insert(repositoryRow, [
    { path: "acme/api" },
    {
      id: "01960000-0000-7000-8000-000000000202",
      externalId: "1002",
      path: "acme/web",
    },
  ]);

  await insert(projectRepositoryRow, [
    { projectId: shop.id, repositoryId: web.id },
    { projectId: shop.id, repositoryId: api.id },
  ]);

  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: shop.id,
  });

  const task = await insert(taskRow, { automationId: automation.id });

  await insert(executionRow, [
    { taskId: task.id, outcome: "failed" },
    {
      id: "01960000-0000-7000-8000-000000000702",
      taskId: task.id,
      outcome: "succeeded",
    },
  ]);

  return { shop, empty };
}

test("lists the projects with their first repository and their latest execution", async ({
  page,
  insert,
}) => {
  await insertProjects(insert);

  await page.goto("/projects");

  await expect(page.getByRole("table")).toMatchAriaSnapshot(`
    - rowgroup:
      - row "Name Repositories Last execution"
    - rowgroup:
      - /children: equal
      - row:
        - cell "Empty"
        - cell
        - cell
      - row:
        - cell "Shop"
        - cell "acme/api +1"
        - cell /Succeeded .+/
  `);
});

test("summarizes no project to a user who is not a member of it", async ({
  outsider,
  insert,
}) => {
  await insertProjects(insert);

  const response = await outsider.get("/api/project-summaries");

  expect(await response.json()).toEqual({ items: [] });
});
