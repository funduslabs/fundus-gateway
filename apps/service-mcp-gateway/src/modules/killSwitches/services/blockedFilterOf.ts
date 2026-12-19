import type { RelationshipFilter } from "@fundusstack/platform-sdk";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";
import { blockedRelation } from "../constants/blockedRelation.ts";
import { blockedResourceOf } from "./blockedResourceOf.ts";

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
