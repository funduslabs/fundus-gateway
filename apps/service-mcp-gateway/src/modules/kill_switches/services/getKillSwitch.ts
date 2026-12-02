import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";

/**
 * `getKillSwitch`: one kill switch of the tenant with its strong `ETag`.
 * Missing, of another tenant or without `mcp_gateway.use_kill_switch` it
 * is `404`.
 */
export async function getKillSwitch(context: RequestContext, killSwitchId: string): Promise<OperationResult> {
  if (!(await canReadKillSwitches(context))) throw notFoundError("The kill switch");
  const row = await withTenantTransaction(context, (transaction) =>
    findKillSwitch(transaction, { killSwitchId }),
  );
  if (row === undefined) throw notFoundError("The kill switch");
  return createResourceResult({ status: 200, resource: killSwitchResourceOf(row) });
}
