import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { BLOCKED_RELATION } from "../constants/BLOCKED_RELATION.ts";
import { blockedResourceOf } from "./blockedResourceOf.ts";

/**
 * The `blocked` relationship a kill switch writes: on a
 * server or tool to the tenant's gateway, which stops it for everyone the
 * gateway admits (no wildcard subject, which the platform refuses), on the
 * tenant's gateway to one user or service account. It is `touch`ed, so a
 * retried write changes nothing.
 *
 * @param row - The kill switch whose relationship is written.
 * @returns The one `touch` update of the `blocked` relationship.
 */
export function blockedUpdatesOf(row: IKillSwitchRow): IRelationshipUpdate[] {
  const { type, id } = blockedResourceOf(row);
  const subject =
    row.personType === null || row.personId === null
      ? `${SCHEMA_TYPES.gateway}:${row.tenantId}`
      : `${row.personType}:${row.personId}`;
  return [
    {
      operation: "touch",
      relationship: { resource: `${type}:${id}`, relation: BLOCKED_RELATION, subject },
    },
  ];
}
