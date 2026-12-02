import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import type { NewGrant } from "../interfaces/NewGrant.ts";
import { type accesses, serverGrantRelations, toolGrantRelation } from "../permissionConstants.ts";

/**
 * The relationship of a grant in the schema fragment (ADR 0001 §2, §5): on
 * the tool (`grantee`) or on the server (`tool_grantee`, …), to a user, a
 * service account, or a team's `member`s or, with subteams, `all_members`.
 */
export function grantRelationshipOf(grant: GrantRow | NewGrant): RelationshipUpdate["relationship"] {
  const relation = serverGrantRelations[grant.access as (typeof accesses)[number]];
  const subject = `${grant.subjectType}:${grant.subjectId}`;
  return {
    resource:
      grant.toolId === null || grant.toolId === undefined
        ? `${schemaTypes.server}:${grant.serverId}`
        : `${schemaTypes.tool}:${grant.toolId}`,
    relation: grant.toolId === null || grant.toolId === undefined ? relation : toolGrantRelation,
    subject:
      grant.subjectType === "team"
        ? `${subject}#${grant.includeSubteams === true ? "all_members" : "member"}`
        : subject,
  };
}
