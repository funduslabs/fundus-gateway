import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RelationshipUpdate } from "@fundusstack/platform-sdk";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";
import { blockedRelation } from "../constants/blockedRelation.ts";
import { blockedResourceOf } from "./blockedResourceOf.ts";

/**
 * The `blocked` relationship a kill switch writes: on a
 * server or tool to the tenant's gateway, which stops it for everyone the
 * gateway admits (no wildcard subject, which the platform refuses), on the
 * tenant's gateway to one user or service account. It is `touch`ed, so a
 * retried write changes nothing.
 */
export function blockedUpdatesOf(row: KillSwitchRow): RelationshipUpdate[] {
  const { type, id } = blockedResourceOf(row);
  const subject =
    row.personType === null || row.personId === null
      ? `${SCHEMA_TYPES.gateway}:${row.tenantId}`
      : `${row.personType}:${row.personId}`;
  return [
    {
      operation: "touch",
      relationship: { resource: `${type}:${id}`, relation: blockedRelation, subject },
    },
  ];
}
