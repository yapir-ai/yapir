import type { AutomationSelect } from "@server/lib/db/schema";
import { agentRow } from "@test/kit/factories/agent";
import { automationRow } from "@test/kit/factories/automation";
import { jiraConnectionRow } from "@test/kit/factories/jira-connection";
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

test("fixes a decimal typed key by key, and a choice of the tool", async ({
  page,
  db,
  insert,
}) => {
  const server = await insert(mcpServerRow, {
    tools: [
      {
        name: "send",
        inputSchema: {
          type: "object",
          properties: {
            delay: { type: "number" },
            priority: { type: "string", enum: ["low", "high"] },
          },
        },
      },
    ],
  });

  const { project, automation } = await insertAutomation(insert, {
    capabilities: [{ name: `mcp.${server.id}.send`, unscoped: false }],
  });

  await page.goto(`/projects/${project.id}/automations/${automation.id}`);
  await page.getByRole("button", { name: "Google Chat · Tools" }).click();
  await page.getByRole("button", { name: "Fixed arguments of send" }).click();
  await page.getByLabel("delay").pressSequentially("1.05");
  await page.getByLabel("priority").click();
  await page.getByRole("option", { name: "high" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save automation" }).click();

  await expect
    .poll(async () => await db.query.automationTable.findFirst())
    .toEqual({
      ...automation,
      capabilities: [
        {
          name: `mcp.${server.id}.send`,
          unscoped: false,
          fixedArguments: { delay: 1.05, priority: "high" },
        },
      ],
    });
});

test("shows a fixed argument that the tool no longer has, and removes it", async ({
  page,
  db,
  insert,
}) => {
  const server = await insert(mcpServerRow);

  const { project, automation } = await insertAutomation(insert, {
    capabilities: [
      {
        name: `mcp.${server.id}.send`,
        unscoped: false,
        fixedArguments: { spaceId: "spaces/AAA" },
      },
    ],
  });

  await page.goto(`/projects/${project.id}/automations/${automation.id}`);
  await expect(
    page.getByText(
      "Fixed argument spaceId of send: The tool does not have this parameter"
    )
  ).toBeVisible();

  await page.getByRole("button", { name: "Google Chat · Tools" }).click();
  await page.getByRole("button", { name: "Remove spaceId" }).click();
  await page.getByLabel("channelId").fill("spaces/BBB");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save automation" }).click();

  await expect
    .poll(async () => await db.query.automationTable.findFirst())
    .toEqual({
      ...automation,
      capabilities: [
        {
          name: `mcp.${server.id}.send`,
          unscoped: false,
          fixedArguments: { channelId: "spaces/BBB" },
        },
      ],
    });
});

test("fixes an argument whose schema has rules that Yapir cannot check", async ({
  page,
  db,
  insert,
}) => {
  const server = await insert(mcpServerRow, {
    tools: [
      {
        name: "send",
        inputSchema: {
          type: "object",
          properties: {
            channelId: { type: "string", pattern: "(?i)^spaces/", $ref: "#" },
          },
        },
      },
    ],
  });

  const { automation } = await insertAutomation(insert, {});

  const capabilities = [
    {
      name: `mcp.${server.id}.send`,
      unscoped: false,
      fixedArguments: { channelId: "spaces/AAA" },
    },
  ];

  const response = await page.request.patch(
    `/api/automations/${automation.id}`,
    { data: { capabilities } }
  );

  expect(response.status()).toBe(200);
  expect(await db.query.automationTable.findFirst()).toEqual({
    ...automation,
    capabilities,
  });
});

test("warns that Jira does not work in a project without a Jira site, until the project has one", async ({
  page,
  insert,
}) => {
  await insert(jiraConnectionRow);

  const { project, automation } = await insertAutomation(insert, {
    triggers: [{ type: "jira.issue_created", expression: "true" }],
    capabilities: [{ name: "jira.issues.comment", unscoped: false }],
  });

  await page.goto(`/projects/${project.id}/automations/${automation.id}`);

  const warnings = page.getByRole("alert");

  await expect(warnings).toContainText([
    "Its Jira triggers never activate the agent.",
    "The Jira tools of the agent fail.",
  ]);

  await warnings
    .first()
    .getByRole("link", { name: "project settings" })
    .click();
  await page.getByLabel("Jira site").click();
  await page.getByRole("option", { name: "atlassian.net" }).click();
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Project updated")).toBeVisible();
  await page.goBack();

  await expect(
    page.getByRole("button", { name: "Jira · Issues issue_created" })
  ).toBeVisible();
  await expect(warnings).toHaveCount(0);
});

test.describe("refuses the grants of a tool", () => {
  const cases = [
    {
      name: "that fix an argument that the tool does not have",
      grants: [{ fixedArguments: { threadId: "spaces/AAA/threads/1" } }],
      title: "INVALID_FIXED_ARGUMENT",
      detail:
        "Fixed argument threadId of send: The tool does not have this parameter",
    },
    {
      name: "that fix an argument against the schema of the tool",
      grants: [{ fixedArguments: { channelId: 42 } }],
      title: "INVALID_FIXED_ARGUMENT",
      detail:
        "Fixed argument channelId of send: Invalid input: expected string, received number",
    },
    {
      name: "that list the tool twice",
      grants: [{ fixedArguments: { channelId: "spaces/AAA" } }, {}],
      title: "DUPLICATE_CAPABILITY",
      detail: "mcp.01960000-0000-7000-8000-000000000601.send is granted twice",
    },
  ];

  for (const { name, grants, title, detail } of cases) {
    test(name, async ({ page, db, insert }) => {
      const server = await insert(mcpServerRow);

      const { automation } = await insertAutomation(insert, {
        capabilities: [{ name: `mcp.${server.id}.send`, unscoped: false }],
      });

      const response = await page.request.patch(
        `/api/automations/${automation.id}`,
        {
          data: {
            capabilities: grants.map((grant) => ({
              name: `mcp.${server.id}.send`,
              unscoped: false,
              ...grant,
            })),
          },
        }
      );

      expect(response.status()).toBe(400);
      expect(await response.json()).toEqual({ title, status: 400, detail });
      expect(await db.query.automationTable.findFirst()).toEqual(automation);
    });
  }
});
