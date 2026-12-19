import type { OutboxTransaction } from "@fundusstack/events-server";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { KillSwitchRow } from "../../../interfaces/KillSwitchRow.ts";
import { blockedFilterOf } from "./blockedFilterOf.ts";
import { killSwitchRecordType } from "../../../constants/killSwitchRecordType.ts";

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
