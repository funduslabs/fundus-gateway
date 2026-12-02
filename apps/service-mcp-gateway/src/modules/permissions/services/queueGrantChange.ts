import type { OutboxTransaction } from "@funduslabs/events-server";
import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import { grantRelationshipOf } from "../mappers/grantRelationshipOf.ts";
import { grantRecordType } from "../permissionConstants.ts";

/**
 * Queues the write of a grant's relationship (`touch`) in its transaction's
 * outbox (ADR 0001 §8) and returns the message ids. It is queued with the
 * grant's server, which stores the ZedToken with the server and the
 * tenant's gateway; a tool's token is its server's (ADR 0008 §9).
 */
export async function queueGrantWrite(outbox: OutboxTransaction, grant: GrantRow): Promise<string[]> {
  const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
    updates: [{ operation: "touch", relationship: grantRelationshipOf(grant) }],
    resource: `${schemaTypes.server}:${grant.serverId}`,
  });
  return id === undefined ? [] : [id];
}

/**
 * Queues the deletion of a grant's relationship by an exact filter, which
 * the platform applies also when the subject has left the tenant meanwhile,
 * so one revocation never holds up the tenant's later changes. It is queued
 * with the grant itself, whose store deletes the revoked grant once SpiceDB
 * confirmed it.
 */
export async function queueGrantDeletion(outbox: OutboxTransaction, grant: GrantRow): Promise<string[]> {
  const { resource, relation, subject } = grantRelationshipOf(grant);
  const separator = resource.lastIndexOf(":");
  return [
    await gatewayOutbox.enqueueRelationshipDelete(outbox, {
      filter: {
        resourceType: resource.slice(0, separator),
        resourceId: resource.slice(separator + 1),
        relation,
        subject,
      },
      resource: `${grantRecordType}:${grant.id}`,
    }),
  ];
}
