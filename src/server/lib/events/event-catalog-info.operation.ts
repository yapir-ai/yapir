import { notFound } from "@server/lib/errors/error.factory";
import { z } from "zod";

import type { EventCatalogInfoParamsDto } from "./event-catalog-info.dto";
import { toResponseDto } from "./event-catalog.dto";
import type { TriggerEventRegistry } from "./event-definition";

export function eventCatalogInfoOperation({
  triggerEventRegistry,
}: {
  triggerEventRegistry: Promise<TriggerEventRegistry>;
}) {
  async function execute({ type }: EventCatalogInfoParamsDto) {
    const definition = (await triggerEventRegistry).get(type);

    if (!definition) {
      throw notFound("UNKNOWN_EVENT_TYPE");
    }

    return {
      ...toResponseDto(definition),
      schema: z.toJSONSchema(definition.schema),
    };
  }

  return { execute };
}

export type EventCatalogInfoOperation = ReturnType<
  typeof eventCatalogInfoOperation
>;
