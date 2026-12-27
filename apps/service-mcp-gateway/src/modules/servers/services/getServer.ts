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
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `getServer`: one server of the tenant with its strong `ETag`. Without a
 * console permission it is `403`, before the server is looked up; missing
 * or of another tenant it is `404`.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param serverId - The ID of the server.
 * @returns The `200` result with the server's resource, or the `403`, `404` or read error.
 */
export async function getServer(
  context: IRequestContext,
  serverId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadServers(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(
      permissionMissingError([
        PERMISSIONS.manageServers,
        PERMISSIONS.approveServers,
        PERMISSIONS.useKillSwitch,
      ]),
    );
  }
  const row = await withTenantTransaction(context, async (transaction) => {
    const found = await findServer(transaction, { serverId });
    return found === undefined ? err(notFoundError("The server")) : ok(found);
  });
  if (!row.isOk) return row;
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row.value) }));
}
