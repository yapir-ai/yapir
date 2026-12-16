import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import type { FixedArguments } from "@server/lib/automations/automation.dto";
import type { McpServerSelect } from "@server/lib/db/schema";
import type {
  CapabilityDefinition,
  CapabilityParameter,
} from "@server/lib/tools/capability-definition";
import { z } from "zod";

import type { McpServerClient } from "./mcp-server.client";
import { mcpToolName } from "./mcp-server.dto";
import type { McpTool } from "./mcp-server.dto";

const ToolArguments = z.record(z.string(), z.json());

const ParameterType = z.object({
  type: z.enum(["string", "number", "integer", "boolean"]),
  description: z.string().optional(),
});

function toParameters({ properties = {} }: McpTool["inputSchema"]) {
  return Object.entries(properties).flatMap(([name, property]) => {
    const parsed = ParameterType.safeParse(property);

    return parsed.success
      ? [
          {
            name,
            description: parsed.data.description,
            type: parsed.data.type === "integer" ? "number" : parsed.data.type,
          } satisfies CapabilityParameter,
        ]
      : [];
  });
}

// Advertises the remote tool's input schema as is, but for the fixed parameters: the remote server validates the arguments.
function remoteInputSchema(
  { properties, required, ...jsonSchema }: McpTool["inputSchema"],
  fixedArguments: FixedArguments
): StandardSchemaWithJSON<z.infer<typeof ToolArguments>> {
  const isOpen = (name: string) => !Object.hasOwn(fixedArguments, name);

  const agentSchema = {
    ...jsonSchema,
    properties:
      properties &&
      Object.fromEntries(
        Object.entries(properties).filter(([name]) => isOpen(name))
      ),
    required: required?.filter(isOpen),
  };

  return {
    "~standard": {
      ...ToolArguments["~standard"],
      jsonSchema: { input: () => agentSchema, output: () => agentSchema },
    },
  };
}

// Each tool of the server's snapshot, proxied with the fixed arguments of its grant: without any, granting it is the only guard.
export function mcpServerCapabilities(
  server: McpServerSelect,
  mcpServerClient: McpServerClient
): CapabilityDefinition[] {
  return server.tools.map((tool) => {
    const name = mcpToolName(server.slug, tool.name);

    return {
      name: `mcp.${server.id}.${tool.name}`,
      provider: { id: server.id, label: server.name },
      resource: { id: "tools", label: "Tools" },
      label: tool.name,
      description: tool.description ?? tool.name,
      parameters: toParameters(tool.inputSchema),
      tools: [
        {
          name,
          register(mcp, _context, { fixedArguments = {} }) {
            mcp.registerTool(
              name,
              {
                description: tool.description,
                inputSchema: remoteInputSchema(
                  tool.inputSchema,
                  fixedArguments
                ),
              },
              async (input) =>
                await mcpServerClient.withClient(
                  server,
                  async (client) =>
                    await client.callTool({
                      name: tool.name,
                      arguments: { ...input, ...fixedArguments },
                    })
                )
            );
          },
        },
      ],
    };
  });
}
