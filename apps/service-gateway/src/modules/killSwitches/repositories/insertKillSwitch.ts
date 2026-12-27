import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import type { INewKillSwitch } from "../interfaces/INewKillSwitch.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/**
 * Inserts an active kill switch of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `kill_switches_switch_target` when a
 * kill switch of the same target is not released yet, and with
 * `foreign_key_violation` when its server or tool is gone; either rolls
 * back the whole transaction.
 *
 * @param transaction - The tenant transaction to write in.
 * @param killSwitch - The new kill switch's ID, scope, stopped server, tool or person, reason and who triggered it.
 * @returns The inserted row, or `internal` if the statement returned none.
 */
export async function insertKillSwitch(
  transaction: ITenantTransaction,
  killSwitch: INewKillSwitch,
): Promise<IResult<IKillSwitchRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(killSwitchesSwitch)
      .values({ ...killSwitch, tenantId: transaction.tenantId })
      .returning(),
    "The kill switch was not inserted.",
  );
}
