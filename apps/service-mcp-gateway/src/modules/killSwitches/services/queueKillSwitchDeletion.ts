import type { OutboxTransaction } from "@fundusstack/events-server";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { blockedFilterOf } from "./blockedFilterOf.ts";
import { KILL_SWITCH_RECORD_TYPE } from "../../../constants/KILL_SWITCH_RECORD_TYPE.ts";

/**
 * Queues the deletion of a released kill switch's relationships by filter.
 * It is queued with the kill switch itself, whose store marks it
 * `released` once SpiceDB confirmed the deletion.
 */
export async function queueKillSwitchDeletion(
  outbox: OutboxTransaction,
  row: IKillSwitchRow,
): Promise<string[]> {
  return [
    await gatewayOutbox.enqueueRelationshipDelete(outbox, {
      filter: blockedFilterOf(row),
      resource: `${KILL_SWITCH_RECORD_TYPE}:${row.id}`,
    }),
  ];
}
