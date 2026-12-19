import type { OutboxTransaction } from "@fundusstack/events-server";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { blockedUpdatesOf } from "./blockedUpdatesOf.ts";

/**
 * Queues the `blocked` relationships of a triggered kill switch in its
 * transaction's outbox and returns the message ids. A server
 * or tool kill switch is queued with the server, which stores the ZedToken
 * with the server and the tenant's gateway; a person's with the gateway.
 */
export async function queueKillSwitchWrite(
  outbox: OutboxTransaction,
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
