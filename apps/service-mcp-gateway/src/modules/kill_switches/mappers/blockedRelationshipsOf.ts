import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipFilter, RelationshipUpdate } from "@funduslabs/platform-sdk";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { blockedRelation, everyone } from "../killSwitchConstants.ts";

/**
 * The resource of a kill switch in the schema fragment (ADR 0001 §6): the
 * server, the tool, or for a person the tenant's gateway.
 */
function blockedResourceOf(row: KillSwitchRow): { readonly type: string; readonly id: string } {
  if (row.toolId !== null) return { type: schemaTypes.tool, id: row.toolId };
  if (row.serverId !== null) return { type: schemaTypes.server, id: row.serverId };
  return { type: schemaTypes.gateway, id: row.tenantId };
}

/**
 * The `blocked` relationships a kill switch writes (ADR 0001 §6): on a
 * server or tool for everyone (`user:*` and `service_account:*`), on the
 * tenant's gateway for one user or service account. They are `touch`ed,
 * so a retried write changes nothing.
 */
export function blockedUpdatesOf(row: KillSwitchRow): RelationshipUpdate[] {
  const { type, id } = blockedResourceOf(row);
  const subjects =
    row.personType === null || row.personId === null ? everyone : [`${row.personType}:${row.personId}`];
  return subjects.map((subject) => ({
    operation: "touch",
    relationship: { resource: `${type}:${id}`, relation: blockedRelation, subject },
  }));
}

/**
 * The filter that deletes a kill switch's relationships: every `blocked`
 * of its server or tool, or the person's on the gateway. Deleting by filter
 * succeeds also when the person has left the tenant meanwhile, where an
 * exact `delete` would be refused and hold up the tenant's later changes.
 */
export function blockedFilterOf(row: KillSwitchRow): RelationshipFilter & { readonly resourceType: string } {
  const { type, id } = blockedResourceOf(row);
  return {
    resourceType: type,
    resourceId: id,
    relation: blockedRelation,
    ...(row.personType === null || row.personId === null
      ? {}
      : { subject: `${row.personType}:${row.personId}` }),
  };
}
