import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { grantRelationshipOf } from "./grantRelationshipOf.ts";
import { GRANT_RECORD_TYPE } from "../../../constants/GRANT_RECORD_TYPE.ts";

/**
 * Queues the deletion of a grant's relationship by an exact filter, which
 * the platform applies also when the subject has left the tenant meanwhile,
 * so one revocation never holds up the tenant's later changes. It is queued
 * with the grant itself, whose store deletes the revoked grant once SpiceDB
 * confirmed it.
 *
 * @param outbox - The outbox of the tenant transaction that revokes the grant.
 * @param grant - The revoked grant.
 * @returns The ID of the one queued outbox message, to apply after the commit.
 */
export async function queueGrantDeletion(outbox: IOutboxTransaction, grant: IGrantRow): Promise<string[]> {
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
      resource: `${GRANT_RECORD_TYPE}:${grant.id}`,
    }),
  ];
}
