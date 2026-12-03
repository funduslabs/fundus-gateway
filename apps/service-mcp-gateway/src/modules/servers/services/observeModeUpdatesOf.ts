import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/**
 * The relationship of observe mode (ADR 0001 §2, §7): `observed` on the
 * server, to the tenant's gateway, so it holds for everyone the gateway
 * admits without a wildcard subject, which the platform refuses. It is
 * `touch`ed when observe mode is switched on and deleted when it is switched
 * off, so writing the state it is in changes nothing.
 */
export function observeModeUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId: string;
  readonly observed: boolean;
}): RelationshipUpdate[] {
  return [
    {
      operation: input.observed ? "touch" : "delete",
      relationship: {
        resource: `${schemaTypes.server}:${input.serverId}`,
        relation: "observed",
        subject: `${schemaTypes.gateway}:${input.tenantId}`,
      },
    },
  ];
}
