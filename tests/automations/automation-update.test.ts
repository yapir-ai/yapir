import type { AutomationSelect } from "@server/lib/db/schema";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { mcpServerRow } from "@test/kit/factories/mcp-server";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { projectRow } from "@test/kit/factories/project";
import type { inserter } from "@test/kit/insert";
import { expect, test } from "@test/kit/test";

async function insertAutomation(
  insert: ReturnType<typeof inserter>,
  override: Partial<AutomationSelect>
) {
  const project = await insert(projectRow);
  const modelProvider = await insert(modelProviderRow);
  const agent = await insert(agentRow, { modelProviderId: modelProvider.id });

  const automation = await insert(automationRow, {
    agentId: agent.id,
    projectId: project.id,
    enabled: false,
    dispatcher: "local",
    ...override,
  });

  return { project, automation };
}

test("fixes an argument of a tool of an MCP server in the capabilities of an automation", async ({
  page,
  db,
  insert,
}) => {
  const server = await insert(mcpServerRow);
  const { project, automation } = await insertAutomation(insert, {});

  await page.goto(`/projects/${project.id}/automations/${automation.id}`);
  await page
    .getByRole("button", { name: "Select additional capabilities" })
    .click();
  await page.getByRole("checkbox", { name: "send" }).check();
  await page.getByRole("button", { name: "Fixed arguments of send" }).click();
  await page.getByLabel("channelId").fill("spaces/AAA");
  await page.keyboard.press("Escape");

  await expect(page.getByText("channelId: spaces/AAA")).toBeVisible();

  await page.getByRole("button", { name: "Save automation" }).click();

  await expect
    .poll(async () => await db.query.automationTable.findFirst())
    .toEqual({
      ...automation,
      capabilities: [
        {
          name: `mcp.${server.id}.send`,
          unscoped: false,
          fixedArguments: { channelId: "spaces/AAA" },
        },
      ],
    });
});

test("keeps the grants that did not change, even for a tool that left the registry", async ({
  page,
  db,
  insert,
}) => {
  const grant = {
    name: "mcp.01960000-0000-7000-8000-000000000699.send",
    unscoped: false,
    fixedArguments: {
      channelId: "spaces/AAA",
      threadId: "spaces/AAA/threads/1",
    },
  };

  const { automation } = await insertAutomation(insert, {
    capabilities: [grant],
  });

  const response = await page.request.patch(
    `/api/automations/${automation.id}`,
    { data: { name: "Announce releases", capabilities: [grant] } }
  );

  expect(response.status()).toBe(200);
  expect(await db.query.automationTable.findFirst()).toEqual({
    ...automation,
    name: "Announce releases",
  });
});

test.describe("refuses to fix an argument of a granted tool", () => {
  const cases = [
    {
      name: "that the tool does not have",
      fixedArguments: { threadId: "spaces/AAA/threads/1" },
    },
    {
      name: "with another type than the tool's",
      fixedArguments: { channelId: 42 },
    },
  ];

  for (const { name, fixedArguments } of cases) {
    test(name, async ({ page, db, insert }) => {
      const server = await insert(mcpServerRow);

      const { automation } = await insertAutomation(insert, {
        capabilities: [{ name: `mcp.${server.id}.send`, unscoped: false }],
      });

      const response = await page.request.patch(
        `/api/automations/${automation.id}`,
        {
          data: {
            capabilities: [
              {
                name: `mcp.${server.id}.send`,
                unscoped: false,
                fixedArguments,
              },
            ],
          },
        }
      );

      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({
        title: "INVALID_FIXED_ARGUMENT",
      });
      expect(await db.query.automationTable.findFirst()).toEqual(automation);
    });
  }
});
