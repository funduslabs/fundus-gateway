import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { IPermissionSubject } from "../interfaces/IPermissionSubject.ts";
import { grantPersonTypeSchema } from "../schemas/grantPersonTypeSchema.ts";

/**
 * The subject of a grant row: a team with whether the grant reaches its
 * subteams, or a user or service account, whose grants never do (check
 * constraint `permissions_grant_subteams`).
 *
 * @param row - The grant row.
 * @returns The subject as the `permissions` resource shows it.
 */
export function permissionSubjectOf(row: IGrantRow): IPermissionSubject {
  if (row.subjectType === "team") {
    return { type: "team", id: row.subjectId, shouldIncludeSubteams: row.includeSubteams };
  }
  return {
    type: grantPersonTypeSchema.parse(row.subjectType),
    id: row.subjectId,
    shouldIncludeSubteams: false,
  };
}
