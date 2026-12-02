import { createId } from "@funduslabs/core";
import type { Actor } from "@funduslabs/core";
import type { OutboxTransaction } from "@funduslabs/events-server";
import { eventPrefix, idPrefixes, schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { RelationshipUpdate } from "@funduslabs/platform-sdk";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import type { ToolGrant } from "../interfaces/ToolGrant.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";

/**
 * SEAM for the permissions API (ADR 0010 §8): grants `call` on tools of one
 * server in the caller's transaction, the way FUN-71 will. Each grant
 * `touch`es `mcp_gateway/tool:<id>#grantee@user:<id>` (or
 * `team:<id>#member`, `#all_members` with subteams) through the outbox and
 * emits one `mcp_gateway.permission_granted` with a fresh `pgr_` id. The
 * grants are not stored as `permissions` resources yet, so they cannot be
 * listed or revoked one by one; FUN-71 replaces this function with its own
 * grant service. Returns the outbox message ids to apply after the commit.
 */
export async function grantToolPermissions(
  outbox: OutboxTransaction,
  input: {
    readonly tenantId: string;
    readonly serverId: string;
    readonly actor: Actor;
    readonly grants: readonly ToolGrant[];
  },
): Promise<string[]> {
  const writes: RelationshipUpdate[] = [];
  for (const grant of input.grants) {
    const subject =
      grant.subject.type === "user"
        ? `user:${grant.subject.id}`
        : `team:${grant.subject.id}#${grant.subject.includeSubteams ? "all_members" : "member"}`;
    writes.push({
      operation: "touch",
      relationship: { resource: `${schemaTypes.tool}:${grant.toolId}`, relation: "grantee", subject },
    });
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.permission_granted`,
      actor: input.actor,
      data: {
        permissionId: createId(idPrefixes.permission),
        serverId: input.serverId,
        objectType: "tool",
        objectId: grant.toolId,
        access: "tools",
        subjectType: grant.subject.type,
        subjectId: grant.subject.id,
        includeSubteams: grant.subject.type === "team" && grant.subject.includeSubteams,
      },
    });
  }
  return queueRelationshipChanges(outbox, {
    tenantId: input.tenantId,
    serverId: input.serverId,
    writes,
    removedToolIds: [],
    serverRemoved: false,
    approvalWithdrawn: false,
  });
}
