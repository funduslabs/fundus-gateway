import type { OutboxTransaction } from "@fundusstack/events-server";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { GrantRow } from "../../../interfaces/GrantRow.ts";
import { grantRelationshipOf } from "./grantRelationshipOf.ts";
import { grantRecordType } from "../../../constants/grantRecordType.ts";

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
