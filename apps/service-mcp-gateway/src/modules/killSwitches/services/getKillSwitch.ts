import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { killSwitchResourceOf } from "./killSwitchResourceOf.ts";
import { findKillSwitch } from "../../../repositories/findKillSwitch.ts";
import { canReadKillSwitches } from "./canReadKillSwitches.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `getKillSwitch`: one kill switch of the tenant with its strong `ETag`.
 * Without `mcp-gateway.use_kill_switch` it is `403`, before the kill
 * switch is looked up; missing or of another tenant it is `404`.
 *
 * @param context - The request context of the caller.
 * @param killSwitchId - The ID of the kill switch to read.
 * @returns A `200` with the `kill-switches` resource.
 */
export async function getKillSwitch(
  context: IRequestContext,
  killSwitchId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadKillSwitches(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.useKillSwitch]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findKillSwitch(transaction, { killSwitchId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The kill switch"));
  return ok(createResourceResult({ status: 200, resource: killSwitchResourceOf(row.value) }));
}
