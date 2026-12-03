import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";

/**
 * The relationships of an approval (ADR 0001 §2, §4): `approved` on the
 * server (unless `serverId` is absent) and on each tool, to the tenant's
 * gateway, so it holds for everyone the gateway admits without a wildcard
 * subject, which the platform refuses. They are `touch`ed, so writing a
 * state that holds already changes nothing, or with `withdraw` deleted,
 * which deletes nothing that does not exist; either way they go in batches
 * of known relationships, never one request per tool.
 */
export function approvalUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId?: string;
  readonly toolIds: readonly string[];
  readonly withdraw?: boolean;
}): RelationshipUpdate[] {
  const resources = [
    ...(input.serverId === undefined ? [] : [`${schemaTypes.server}:${input.serverId}`]),
    ...input.toolIds.map((toolId) => `${schemaTypes.tool}:${toolId}`),
  ];
  const subject = `${schemaTypes.gateway}:${input.tenantId}`;
  return resources.map((resource): RelationshipUpdate => ({
    operation: input.withdraw === true ? "delete" : "touch",
    relationship: { resource, relation: "approved", subject },
  }));
}
