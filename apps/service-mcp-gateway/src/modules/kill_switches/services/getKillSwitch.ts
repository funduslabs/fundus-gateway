import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `getKillSwitch`: one kill switch of the tenant with its strong `ETag`.
 * Without `mcp-gateway.use_kill_switch` it is `403`, before the kill
 * switch is looked up; missing or of another tenant it is `404`.
 */
export async function getKillSwitch(context: RequestContext, killSwitchId: string): Promise<OperationResult> {
  if (!(await canReadKillSwitches(context)))
    throw fundusErrorOf(permissionMissingError([permissions.useKillSwitch]));
  const row = await withTenantTransactionThrowing(context, (transaction) =>
    findKillSwitch(transaction, { killSwitchId }),
  );
  if (row === undefined) throw fundusErrorOf(notFoundError("The kill switch"));
  return createResourceResult({ status: 200, resource: killSwitchResourceOf(row) });
}
