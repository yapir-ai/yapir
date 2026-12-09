import { toResponseDto } from "./event-catalog.dto";
import type { TriggerEventRegistry } from "./event-definition";

export function eventCatalogListOperation({
  triggerEventRegistry,
}: {
  triggerEventRegistry: Promise<TriggerEventRegistry>;
}) {
  async function execute() {
    return [...(await triggerEventRegistry).values()].map(toResponseDto);
  }

  return { execute };
}

export type EventCatalogListOperation = ReturnType<
  typeof eventCatalogListOperation
>;
