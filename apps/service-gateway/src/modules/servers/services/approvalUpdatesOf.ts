import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";

/**
 * The relationships of an approval: `approved` on the
 * server (unless `serverId` is absent) and on each tool, to the tenant's
 * gateway, so it holds for everyone the gateway admits without a wildcard
 * subject, which the platform refuses. They are `touch`ed, so writing a
 * state that holds already changes nothing, or with `withdraw` deleted,
 * which deletes nothing that does not exist; either way they go in batches
 * of known relationships, never one request per tool.
 *
 * @param input - The tenant's ID, the server's and tools' IDs, and whether the approval is withdrawn.
 * @returns One update per server and tool, `delete` when withdrawn and `touch` otherwise.
 */
export function approvalUpdatesOf(input: {
  readonly tenantId: string;
  readonly serverId?: string;
  readonly toolIds: readonly string[];
  readonly shouldWithdraw?: boolean;
}): IRelationshipUpdate[] {
  const resources = [
    ...(input.serverId === undefined ? [] : [`${SCHEMA_TYPES.server}:${input.serverId}`]),
    ...input.toolIds.map((toolId) => `${SCHEMA_TYPES.tool}:${toolId}`),
  ];
  const subject = `${SCHEMA_TYPES.gateway}:${input.tenantId}`;
  return resources.map((resource): IRelationshipUpdate => ({
    operation: input.shouldWithdraw === true ? "delete" : "touch",
    relationship: { resource, relation: "approved", subject },
  }));
}
