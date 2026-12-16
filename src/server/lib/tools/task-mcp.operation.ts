import { McpServer } from "@modelcontextprotocol/server";
import type { FixedArguments } from "@server/lib/automations/automation.dto";
import type { ExecutionSelect } from "@server/lib/db/schema";
import type { EventRegistry } from "@server/lib/events/event-definition";
import type { TaskService } from "@server/lib/tasks/task.service";
import { createMcpHandler } from "agents/mcp/server";

import type {
  CapabilityDefinition,
  CapabilityRegistry,
  ToolDefinition,
  ToolGrant,
  ToolScope,
} from "./capability-definition";

function grantScope(
  capability: CapabilityDefinition,
  unscoped: boolean
): ToolScope {
  if (capability.scopable) {
    return unscoped ? "unscoped" : "scoped";
  }
}

const hasParameters = (
  { parameters = [] }: CapabilityDefinition,
  fixedArguments: FixedArguments = {}
) =>
  Object.keys(fixedArguments).every((name) =>
    parameters.some((parameter) => parameter.name === name)
  );

export function taskMcpOperation({
  taskService,
  eventRegistry,
  capabilityRegistry,
}: {
  taskService: TaskService;
  eventRegistry: Promise<EventRegistry>;
  capabilityRegistry: Promise<CapabilityRegistry>;
}) {
  async function execute(request: Request, execution: ExecutionSelect) {
    const context = {
      ...(await taskService.load(execution.taskId)),
      execution,
    };

    const [eventDefinitions, capabilityDefinitions] = await Promise.all([
      eventRegistry,
      capabilityRegistry,
    ]);

    const grants = new Map([
      ...context.automation.triggers.flatMap(({ type }) =>
        // A trigger can name a type that left the registry, such as a former event type.
        (eventDefinitions.get(type)?.capabilities ?? []).map(
          (name) => [name, { name, unscoped: false }] as const
        )
      ),
      ...context.automation.capabilities.map(
        (grant) => [grant.name, grant] as const
      ),
    ]);

    const tools = new Map<
      string,
      { definition: ToolDefinition; grant: ToolGrant }
    >();

    for (const [name, { unscoped, fixedArguments }] of grants) {
      // A granted capability can leave the registry, such as the tool of a deleted MCP server, or lose a fixed parameter: its tools are then not exposed.
      const capability = capabilityDefinitions.get(name);

      if (!capability || !hasParameters(capability, fixedArguments)) {
        continue;
      }

      for (const definition of capability.tools) {
        const known = tools.get(definition.name)?.grant.scope;
        tools.set(definition.name, {
          definition,
          grant: {
            scope:
              known === "unscoped"
                ? known
                : (grantScope(capability, unscoped) ?? known),
            fixedArguments,
          },
        });
      }
    }

    const handler = createMcpHandler(
      () => {
        const server = new McpServer({ name: "yapir", version: "1.0.0" });

        for (const { definition, grant } of tools.values()) {
          definition.register(server, context, grant);
        }

        return server;
      },
      // Hono has already routed the request: serve the path it matched.
      { route: new URL(request.url).pathname, corsOptions: false }
    );

    return await handler.fetch(request);
  }

  return { execute };
}
