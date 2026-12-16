import { mcpServerRow } from "@test/kit/factories/mcp-server";
import {
  executionToken,
  insertRunningExecution,
} from "@test/kit/running-execution";
import { expect, test } from "@test/kit/test";

const channel = "spaces/AAA";

test("an agent whose grant fixes the channel sees the tool without it, and its message goes to the fixed channel", async ({
  insert,
  mcp,
  remoteMcpServer,
}) => {
  const server = await insert(mcpServerRow, { url: remoteMcpServer.url });

  await insertRunningExecution(insert, {
    capabilities: [
      {
        name: `mcp.${server.id}.send`,
        unscoped: false,
        fixedArguments: { channelId: channel },
      },
    ],
  });

  const tool = `mcp_${server.slug}_send`;

  expect(await mcp.inputSchema(executionToken, tool)).toEqual({
    type: "object",
    properties: {
      message: { type: "string", description: "The text to send" },
    },
    required: ["message"],
  });

  expect(
    await mcp.call(executionToken, tool, {
      channelId: "spaces/ZZZ",
      message: "Release 1.2 is out",
    })
  ).toEqual({ sent: true });
  expect(remoteMcpServer.calls).toEqual([
    { channelId: channel, message: "Release 1.2 is out" },
  ]);
});

test("an agent whose grant fixes a parameter that the tool no longer has gets no tool", async ({
  insert,
  mcp,
}) => {
  const server = await insert(mcpServerRow, {
    tools: [
      {
        name: "send",
        inputSchema: {
          type: "object",
          properties: { message: { type: "string" } },
          required: ["message"],
        },
      },
    ],
  });

  await insertRunningExecution(insert, {
    capabilities: [
      {
        name: `mcp.${server.id}.send`,
        unscoped: false,
        fixedArguments: { channelId: channel },
      },
    ],
  });

  expect(await mcp.tools(executionToken)).toEqual([]);
});

test("an agent whose grant fixes a value that the tool no longer accepts keeps the tool", async ({
  insert,
  mcp,
}) => {
  const server = await insert(mcpServerRow, {
    tools: [
      {
        name: "send",
        inputSchema: {
          type: "object",
          properties: { channelId: { type: "string", enum: ["spaces/BBB"] } },
        },
      },
    ],
  });

  await insertRunningExecution(insert, {
    capabilities: [
      {
        name: `mcp.${server.id}.send`,
        unscoped: false,
        fixedArguments: { channelId: channel },
      },
    ],
  });

  expect(await mcp.tools(executionToken)).toEqual([`mcp_${server.slug}_send`]);
});
