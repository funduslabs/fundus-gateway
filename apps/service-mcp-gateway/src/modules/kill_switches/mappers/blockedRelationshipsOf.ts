import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipFilter, RelationshipUpdate } from "@funduslabs/platform-sdk";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { blockedRelation } from "../killSwitchConstants.ts";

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
 * The `blocked` relationship a kill switch writes (ADR 0001 §6): on a
 * server or tool to the tenant's gateway, which stops it for everyone the
 * gateway admits (no wildcard subject, which the platform refuses), on the
 * tenant's gateway to one user or service account. It is `touch`ed, so a
 * retried write changes nothing.
 */
export function blockedUpdatesOf(row: KillSwitchRow): RelationshipUpdate[] {
  const { type, id } = blockedResourceOf(row);
  const subject =
    row.personType === null || row.personId === null
      ? `${schemaTypes.gateway}:${row.tenantId}`
      : `${row.personType}:${row.personId}`;
  return [
    {
      operation: "touch",
      relationship: { resource: `${type}:${id}`, relation: blockedRelation, subject },
    },
  ];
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
