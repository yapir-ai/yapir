import { agentRow } from "@test/kit/factories/agent";
import { mcpServerRow } from "@test/kit/factories/mcp-server";
import { modelProviderRow } from "@test/kit/factories/model-provider";
import { expect, test } from "@test/kit/test";

test.describe("refuses the default grants of a tool", () => {
  const cases = [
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
      const modelProvider = await insert(modelProviderRow);

      const agent = await insert(agentRow, {
        modelProviderId: modelProvider.id,
      });

      const response = await page.request.patch(`/api/agents/${agent.id}`, {
        data: {
          capabilities: grants.map((grant) => ({
            name: `mcp.${server.id}.send`,
            unscoped: false,
            ...grant,
          })),
        },
      });

      expect(response.status()).toBe(400);
      expect(await response.json()).toEqual({ title, status: 400, detail });
      expect(await db.query.agentTable.findFirst()).toEqual(agent);
    });
  }
});
