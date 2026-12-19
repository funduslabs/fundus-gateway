import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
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
 */
export async function insertKillSwitch(
  transaction: ITenantTransaction,
  killSwitch: INewKillSwitch,
): Promise<IResult<IKillSwitchRow, RequestError>> {
  return rowOf(
    await transaction.database
      .insert(killSwitchesSwitch)
      .values({ ...killSwitch, tenantId: transaction.tenantId })
      .returning(),
    "The kill switch was not inserted.",
  );
}
