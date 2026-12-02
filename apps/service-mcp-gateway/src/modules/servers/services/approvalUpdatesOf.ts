import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/** The wildcard subjects of a state that holds for everyone (ADR 0001 §2). */
const EVERYONE = ["user:*", "service_account:*"] as const;

/**
 * The relationships of an approval (ADR 0001 §4): `approved` for everyone
 * on the server and on each approved tool, `touch`ed, so writing a state
 * that holds already changes nothing.
 */
export function approvalUpdatesOf(input: {
  readonly serverId: string;
  readonly toolIds: readonly string[];
}): RelationshipUpdate[] {
  const resources = [
    `${schemaTypes.server}:${input.serverId}`,
    ...input.toolIds.map((toolId) => `${schemaTypes.tool}:${toolId}`),
  ];
  return resources.flatMap((resource) =>
    EVERYONE.map((subject): RelationshipUpdate => ({
      operation: "touch",
      relationship: { resource, relation: "approved", subject },
    })),
  );
}
