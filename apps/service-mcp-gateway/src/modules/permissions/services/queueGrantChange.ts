import type { OutboxTransaction } from "@funduslabs/events-server";
import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import { grantRelationshipOf } from "../mappers/grantRelationshipOf.ts";
import { grantRecordType } from "../permissionConstants.ts";

/** Updates per relationship write, below the platform's 1000 per batch. */
const BATCH_SIZE = 500;

/**
 * Queues the writes of grants' relationships (`touch`) of one server in
 * their transaction's outbox (ADR 0001 §8), at most 500 per message, and
 * returns the message ids. They are queued with the grants' server, which
 * stores the ZedToken with the server and the tenant's gateway; a tool's
 * token is its server's (ADR 0008 §9).
 */
export async function queueGrantWrites(
  outbox: OutboxTransaction,
  grants: readonly GrantRow[],
): Promise<string[]> {
  const ids: string[] = [];
  for (let start = 0; start < grants.length; start += BATCH_SIZE) {
    const batch = grants.slice(start, start + BATCH_SIZE);
    const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
      updates: batch.map((grant) => ({ operation: "touch", relationship: grantRelationshipOf(grant) })),
      resource: `${schemaTypes.server}:${batch[0]?.serverId ?? ""}`,
    });
    if (id !== undefined) ids.push(id);
  }
  return ids;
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
