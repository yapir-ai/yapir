import { isDeepStrictEqual } from "node:util";

import type { CapabilityGrant } from "@server/lib/automations/automation.dto";
import { badRequest } from "@server/lib/errors/error.factory";

import type { CapabilityRegistry } from "./capability-definition";
import { fixedArgumentErrors } from "./capability-parameter";

// Granted capabilities can leave the registry, such as the tools of a deleted MCP server: only new or changed grants must be valid.
export const changedGrants = (
  grants: CapabilityGrant[],
  stored: CapabilityGrant[]
) =>
  grants.filter(
    (grant) => !stored.some((other) => isDeepStrictEqual(other, grant))
  );

export function requireValidGrants(
  registry: CapabilityRegistry,
  grants: CapabilityGrant[],
  stored: CapabilityGrant[]
) {
  for (const { name, fixedArguments } of changedGrants(grants, stored)) {
    if (grants.filter((grant) => grant.name === name).length > 1) {
      throw badRequest("DUPLICATE_CAPABILITY", `${name} is granted twice`);
    }

    const capability = registry.get(name);

    const error =
      capability && fixedArgumentErrors(capability, fixedArguments)[0];

    if (error) {
      throw badRequest("INVALID_FIXED_ARGUMENT", error);
    }
  }
}
