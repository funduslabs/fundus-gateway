import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";

/**
 * The relationship of observe mode: `observed` on the
 * server, to the tenant's gateway, so it holds for everyone the gateway
 * admits without a wildcard subject, which the platform refuses. It is
 * `touch`ed when observe mode is switched on and deleted when it is switched
 * off, so writing the state it is in changes nothing.
 *
 * @param input - The tenant's ID, the server's ID and whether observe mode is on.
 * @returns The one update of the server's `observed` relationship.
 */
export function observeModeUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId: string;
  readonly isObserved: boolean;
}): IRelationshipUpdate[] {
  return [
    {
      operation: input.isObserved ? "touch" : "delete",
      relationship: {
        resource: `${SCHEMA_TYPES.server}:${input.serverId}`,
        relation: "observed",
        subject: `${SCHEMA_TYPES.gateway}:${input.tenantId}`,
      },
    },
  ];
}
