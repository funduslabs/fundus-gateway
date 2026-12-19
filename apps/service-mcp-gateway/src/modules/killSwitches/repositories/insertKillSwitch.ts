import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import type { NewKillSwitch } from "../interfaces/NewKillSwitch.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Inserts an active kill switch of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `kill_switches_switch_target` when a
 * kill switch of the same target is not released yet, and with
 * `foreign_key_violation` when its server or tool is gone; either rolls
 * back the whole transaction.
 */
export async function insertKillSwitch(
  transaction: TenantTransaction,
  killSwitch: NewKillSwitch,
): Promise<IResult<KillSwitchRow, RequestError>> {
  return rowOf(
    await transaction.database
      .insert(killSwitchesSwitch)
      .values({ ...killSwitch, tenantId: transaction.tenantId })
      .returning(),
    "The kill switch was not inserted.",
  );
}
