import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { withoutUnknownMembers } from "./withoutUnknownMembers.ts";

/**
 * The `actor` of an OCSF API Activity event: the pseudonym (`user.uid`)
 * with the principal type kept, never a user id, and the permission the
 * decision was taken on.
 *
 * @param row - The audit record.
 * @returns The actor's object without its unknown attributes.
 */
export function ocsfActorOf(row: IAuditRecordRow): Record<string, unknown> {
  return withoutUnknownMembers({
    user:
      row.principalType === "user"
        ? { uid: row.principal, type_id: 1, type: "User" }
        : { uid: row.principal, type_id: 4, type: "Service" },
    authorizations:
      row.permission === null
        ? undefined
        : [{ decision: row.decision, policy: { uid: row.permission, name: row.permission } }],
  });
}
