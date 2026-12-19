import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RelationshipUpdate } from "@fundusstack/platform-sdk";
import type { GrantRow } from "../../../interfaces/GrantRow.ts";
import type { NewGrant } from "../interfaces/NewGrant.ts";
import { type accesses } from "../constants/accesses.ts";
import { serverGrantRelations } from "../constants/serverGrantRelations.ts";
import { toolGrantRelation } from "../constants/toolGrantRelation.ts";

/**
 * The relationship of a grant in the schema fragment: on
 * the tool (`grantee`) or on the server (`tool_grantee`, …), to a user, a
 * service account, or a team's `member`s or, with subteams, `all_members`.
 */
export function grantRelationshipOf(grant: GrantRow | NewGrant): RelationshipUpdate["relationship"] {
  const relation = serverGrantRelations[grant.access as (typeof accesses)[number]];
  const subject = `${grant.subjectType}:${grant.subjectId}`;
  return {
    resource:
      grant.toolId === null || grant.toolId === undefined
        ? `${SCHEMA_TYPES.server}:${grant.serverId}`
        : `${SCHEMA_TYPES.tool}:${grant.toolId}`,
    relation: grant.toolId === null || grant.toolId === undefined ? relation : toolGrantRelation,
    subject:
      grant.subjectType === "team"
        ? `${subject}#${grant.includeSubteams === true ? "all_members" : "member"}`
        : subject,
  };
}
