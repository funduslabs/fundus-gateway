import type { IRelationshipFilter } from "@fundusstack/platform-sdk";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { BLOCKED_RELATION } from "../constants/BLOCKED_RELATION.ts";
import { blockedResourceOf } from "./blockedResourceOf.ts";

/**
 * The filter that deletes a kill switch's relationships: every `blocked`
 * of its server or tool, or the person's on the gateway. Deleting by filter
 * succeeds also when the person has left the tenant meanwhile, where an
 * exact `delete` would be refused and hold up the tenant's later changes.
 *
 * @param row - The kill switch whose relationships are deleted.
 * @returns The filter on the blocked resource and `blocked` relation, with the person as subject for a person.
 */
export function blockedFilterOf(
  row: IKillSwitchRow,
): IRelationshipFilter & { readonly resourceType: string } {
  const { type, id } = blockedResourceOf(row);
  return {
    resourceType: type,
    resourceId: id,
    relation: BLOCKED_RELATION,
    ...(row.personType === null || row.personId === null
      ? {}
      : { subject: `${row.personType}:${row.personId}` }),
  };
}
