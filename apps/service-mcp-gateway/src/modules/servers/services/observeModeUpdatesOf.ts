import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/** The wildcard subjects of a state that holds for everyone (ADR 0001 §2). */
const EVERYONE = ["user:*", "service_account:*"] as const;

/**
 * The relationships of observe mode (ADR 0001 §7): `observed` for everyone
 * on the server, `touch`ed when it is switched on and deleted when it is
 * switched off, so writing the state it is in changes nothing.
 */
export function observeModeUpdatesOf(input: {
  readonly serverId: string;
  readonly observed: boolean;
}): RelationshipUpdate[] {
  const resource = `${schemaTypes.server}:${input.serverId}`;
  return EVERYONE.map((subject): RelationshipUpdate => ({
    operation: input.observed ? "touch" : "delete",
    relationship: { resource, relation: "observed", subject },
  }));
}
