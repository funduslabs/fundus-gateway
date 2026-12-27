import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { blockedFilterOf } from "./blockedFilterOf.ts";
import { KILL_SWITCH_RECORD_TYPE } from "../../../constants/KILL_SWITCH_RECORD_TYPE.ts";

/**
 * Queues the deletion of a released kill switch's relationships by filter.
 * It is queued with the kill switch itself, whose store marks it
 * `released` once SpiceDB confirmed the deletion.
 *
 * @param outbox - The outbox of the tenant transaction that releases the kill switch.
 * @param row - The kill switch being released.
 * @returns The ID of the queued outbox message, as a list of one.
 */
export async function queueKillSwitchDeletion(
  outbox: IOutboxTransaction,
  row: IKillSwitchRow,
): Promise<string[]> {
  return [
    await gatewayOutbox.enqueueRelationshipDelete(outbox, {
      filter: blockedFilterOf(row),
      resource: `${KILL_SWITCH_RECORD_TYPE}:${row.id}`,
    }),
  ];
}
