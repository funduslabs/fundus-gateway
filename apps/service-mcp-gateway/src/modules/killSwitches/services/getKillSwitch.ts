import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `getKillSwitch`: one kill switch of the tenant with its strong `ETag`.
 * Without `mcp-gateway.use_kill_switch` it is `403`, before the kill
 * switch is looked up; missing or of another tenant it is `404`.
 */
export async function getKillSwitch(
  context: RequestContext,
  killSwitchId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.useKillSwitch]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findKillSwitch(transaction, { killSwitchId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The kill switch"));
  return ok(createResourceResult({ status: 200, resource: killSwitchResourceOf(row.value) }));
}
