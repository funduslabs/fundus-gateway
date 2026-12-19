import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RelationshipUpdate } from "@fundusstack/platform-sdk";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { INewGrant } from "../interfaces/INewGrant.ts";
import { SERVER_GRANT_RELATIONS } from "../constants/SERVER_GRANT_RELATIONS.ts";
import { TOOL_GRANT_RELATION } from "../constants/TOOL_GRANT_RELATION.ts";
import { grantAccessSchema } from "../schemas/grantAccessSchema.ts";

/**
 * The relationship of a grant in the schema fragment: on
 * the tool (`grantee`) or on the server (`tool_grantee`, …), to a user, a
 * service account, or a team's `member`s or, with subteams, `all_members`.
 *
 * @param grant - The stored or new grant.
 * @returns The relationship's resource, relation and subject, as SpiceDB writes or deletes it.
 */
export function grantRelationshipOf(grant: IGrantRow | INewGrant): RelationshipUpdate["relationship"] {
  const relation = SERVER_GRANT_RELATIONS[grantAccessSchema.parse(grant.access)];
  const subject = `${grant.subjectType}:${grant.subjectId}`;
  return {
    resource:
      grant.toolId === null || grant.toolId === undefined
        ? `${SCHEMA_TYPES.server}:${grant.serverId}`
        : `${SCHEMA_TYPES.tool}:${grant.toolId}`,
    relation: grant.toolId === null || grant.toolId === undefined ? relation : TOOL_GRANT_RELATION,
    subject:
      grant.subjectType === "team"
        ? `${subject}#${grant.includeSubteams === true ? "all_members" : "member"}`
        : subject,
  };
}
