import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/** The wildcard subjects of a state that holds for everyone (ADR 0001 §2). */
const EVERYONE = ["user:*", "service_account:*"] as const;

/**
 * The relationships of an approval (ADR 0001 §4): `approved` for everyone
 * on the server (unless `serverId` is absent) and on each tool. They are
 * `touch`ed, so writing a state that holds already changes nothing, or with
 * `withdraw` deleted, which deletes nothing that does not exist; either way
 * they go in batches of known relationships, never one request per tool.
 */
export function approvalUpdatesOf(input: {
  readonly serverId?: string;
  readonly toolIds: readonly string[];
  readonly withdraw?: boolean;
}): RelationshipUpdate[] {
  const resources = [
    ...(input.serverId === undefined ? [] : [`${schemaTypes.server}:${input.serverId}`]),
    ...input.toolIds.map((toolId) => `${schemaTypes.tool}:${toolId}`),
  ];
  return resources.flatMap((resource) =>
    EVERYONE.map((subject): RelationshipUpdate => ({
      operation: input.withdraw === true ? "delete" : "touch",
      relationship: { resource, relation: "approved", subject },
    })),
  );
}
