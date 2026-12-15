import { mcpServerTable } from "@server/lib/db/schema";
import type { McpServerSelect } from "@server/lib/db/schema";

export function mcpServerRow(
  override?: Partial<McpServerSelect>
): McpServerSelect {
  return {
    id: "01960000-0000-7000-8000-000000000601",
    deletedAt: null,
    name: "Google Chat",
    slug: "google-chat",
    url: "http://127.0.0.1:9/mcp",
    headerName: null,
    headerValue: null,
    fixedIp: false,
    tools: [
      {
        name: "send",
        description: "Send a message to a channel",
        inputSchema: {
          type: "object",
          properties: {
            channelId: {
              type: "string",
              description: "The channel to send to",
            },
            message: { type: "string", description: "The text to send" },
          },
          required: ["channelId", "message"],
        },
      },
    ],
    ...override,
  };
}

mcpServerRow.table = mcpServerTable;
