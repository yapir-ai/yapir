import type { TriggerEventDefinition } from "./event-definition";

export const toResponseDto = (definition: TriggerEventDefinition) => ({
  type: definition.type,
  provider: definition.provider,
  resource: definition.resource,
  label: definition.label,
  capabilities: definition.capabilities,
  gitHost: definition.gitHost,
  webhookId: definition.webhookId,
});
