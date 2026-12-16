import type { Clock } from "@server/lib/clock/clock";
import type { Db, Transaction } from "@server/lib/db";
import { effectTable } from "@server/lib/db/schema";
import { forbidden } from "@server/lib/errors/error.factory";
import type {
  ResourcePresentation,
  ResourceReference,
  YapirAuthor,
} from "@server/lib/events/event-definition";
import { recordActivity } from "@server/lib/resources/resource-observe";
import type { ResourceActivityType } from "@server/lib/resources/resource.dto";
import type { ToolContext } from "@server/lib/tools/capability-definition";

function header(agentName: string) {
  return `**${agentName}**\n\n`;
}

export function effectService({ db, clock }: { db: Db; clock: Clock }) {
  async function record(
    resource: ResourceReference,
    presentation: ResourcePresentation,
    context: ToolContext
  ) {
    await db
      .insert(effectTable)
      .values({
        ...resource,
        automationId: context.automation.id,
        taskId: context.task.id,
        agentId: context.agent.id,
        agentName: context.agent.name,
        executionId: context.execution.id,
        presentation,
        createdAt: clock.now,
      })
      // A commit pushed again is already recorded.
      .onConflictDoNothing();
  }

  async function recordWithActivity(
    effect: ResourceReference,
    presentation: ResourcePresentation,
    context: ToolContext,
    activity: { resource: ResourceReference; type: ResourceActivityType }
  ) {
    await record(effect, presentation, context);

    await recordActivity(db, activity.resource, effect, {
      type: activity.type,
      eventId: `${effect.integration}:${effect.host}:${effect.kind}:${effect.externalId}`,
      actor: { name: context.agent.name, agentId: context.agent.id },
      at: clock.now,
    });
  }

  function withHeader(body: string, context: ToolContext) {
    return header(context.agent.name) + body;
  }

  async function author(
    resource: ResourceReference | null | undefined,
    reader: Db | Transaction = db
  ): Promise<YapirAuthor | null> {
    if (!resource) {
      return null;
    }

    const effect = await reader.query.effectTable.findFirst({
      columns: {
        agentId: true,
        agentName: true,
        automationId: true,
        taskId: true,
      },
      where: resource,
    });

    return effect ?? null;
  }

  async function requireThreadAuthor(
    resource: ResourceReference,
    context: ToolContext
  ) {
    const effect = await db.query.effectTable.findFirst({ where: resource });

    if (effect?.agentId !== context.agent.id) {
      throw forbidden("THREAD_NOT_OWNED");
    }
  }

  return {
    record,
    recordWithActivity,
    withHeader,
    author,
    requireThreadAuthor,
  };
}

export type EffectService = ReturnType<typeof effectService>;
