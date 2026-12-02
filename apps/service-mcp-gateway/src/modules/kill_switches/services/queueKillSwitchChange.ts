import type { OutboxTransaction } from "@funduslabs/events-server";
import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { blockedFilterOf, blockedUpdatesOf } from "../mappers/blockedRelationshipsOf.ts";
import { killSwitchRecordType } from "../killSwitchConstants.ts";

/**
 * Queues the `blocked` relationships of a triggered kill switch in its
 * transaction's outbox (ADR 0001 §8) and returns the message ids. A server
 * or tool kill switch is queued with the server, which stores the ZedToken
 * with the server and the tenant's gateway; a person's with the gateway.
 */
export async function queueKillSwitchWrite(outbox: OutboxTransaction, row: KillSwitchRow): Promise<string[]> {
  const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
    updates: blockedUpdatesOf(row),
    resource:
      row.serverId === null
        ? `${schemaTypes.gateway}:${row.tenantId}`
        : `${schemaTypes.server}:${row.serverId}`,
  });
  return id === undefined ? [] : [id];
}

/**
 * Queues the deletion of a released kill switch's relationships by filter.
 * It is queued with the kill switch itself, whose store marks it
 * `released` once SpiceDB confirmed the deletion.
 */
export async function queueKillSwitchDeletion(
  outbox: OutboxTransaction,
  row: KillSwitchRow,
): Promise<string[]> {
  return [
    await gatewayOutbox.enqueueRelationshipDelete(outbox, {
      filter: blockedFilterOf(row),
      resource: `${killSwitchRecordType}:${row.id}`,
    }),
  ];
}
