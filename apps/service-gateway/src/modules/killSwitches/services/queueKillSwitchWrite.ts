import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { blockedUpdatesOf } from "./blockedUpdatesOf.ts";

/**
 * Queues the `blocked` relationships of a triggered kill switch in its
 * transaction's outbox and returns the message ids. A server
 * or tool kill switch is queued with the server, which stores the ZedToken
 * with the server and the tenant's gateway; a person's with the gateway.
 *
 * @param outbox - The outbox of the tenant transaction that triggers the kill switch.
 * @param row - The triggered kill switch.
 * @returns The ID of the queued outbox message, or none if nothing was queued.
 */
export async function queueKillSwitchWrite(
  outbox: IOutboxTransaction,
  row: IKillSwitchRow,
): Promise<string[]> {
  const id = await gatewayOutbox.enqueueRelationshipWrite(outbox, {
    updates: blockedUpdatesOf(row),
    resource:
      row.serverId === null
        ? `${SCHEMA_TYPES.gateway}:${row.tenantId}`
        : `${SCHEMA_TYPES.server}:${row.serverId}`,
  });
  return id === undefined ? [] : [id];
}
