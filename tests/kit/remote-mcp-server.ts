import { once } from "node:events";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";

import {
  McpServer,
  WebStandardStreamableHTTPServerTransport,
} from "@modelcontextprotocol/server";
import { z } from "zod";

export async function startRemoteMcpServer() {
  const calls: { channelId: string; message: string }[] = [];

  async function serve(request: IncomingMessage, response: ServerResponse) {
    const method = request.method!;

    const webResponse = await handle(
      new Request(`http://${request.headers.host}${request.url}`, {
        method,
        headers: Object.entries(request.headers).flatMap(([name, value]) =>
          value === undefined ? [] : [[name, String(value)]]
        ),
        body: method === "POST" ? await text(request) : undefined,
      })
    );

    response.writeHead(
      webResponse.status,
      Object.fromEntries(webResponse.headers)
    );
    response.end(Buffer.from(await webResponse.arrayBuffer()));
  }

  async function handle(request: Request) {
    const mcpServer = new McpServer({ name: "chat", version: "1.0.0" });

    mcpServer.registerTool(
      "send",
      {
        inputSchema: z.object({ channelId: z.string(), message: z.string() }),
      },
      (input) => {
        calls.push(input);

        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ sent: true }) },
          ],
        };
      }
    );

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await mcpServer.connect(transport);

    return await transport.handleRequest(request);
  }

  const server = createServer((request, response) => {
    void serve(request, response);
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = z.object({ port: z.number() }).parse(server.address());

  return {
    url: `http://127.0.0.1:${port}/mcp`,
    calls,
    close: async () => {
      server.close();
      await once(server, "close");
    },
  };
}
