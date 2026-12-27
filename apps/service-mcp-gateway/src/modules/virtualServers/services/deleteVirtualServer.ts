import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  checkIfMatch,
  computeEtag,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { deleteVirtualServerRow } from "../repositories/deleteVirtualServerRow.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "../../../services/virtualServerResourcesOf.ts";

/**
 * `deleteVirtualServer`: deletes a virtual server and its selection of
 * tools with `If-Match`; the servers and tools themselves stay. Needs
 * `mcp-gateway.manage_servers`; a virtual server that is missing or of
 * another tenant is `404`, and so is every one without the permission.
 * Emits `mcp-gateway.virtual_server.deleted` in the same transaction.
 *
 * @param context - The request's context.
 * @param input - The virtual server's ID and the `If-Match` header the caller sent.
 * @returns The `204` answer, or the `404`, `412` or other request error.
 */
export async function deleteVirtualServer(
  context: IRequestContext,
  input: { readonly virtualServerId: string; readonly ifMatch: string },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { virtualServerId } = input;
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The virtual server"));
  const { caller } = context;
  const deleted = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId, shouldLock: true });
    if (row === undefined) return err(notFoundError("The virtual server"));
    const [current] = await virtualServerResourcesOf(transaction, [row], { shouldLock: true });
    if (current === undefined) return err(notFoundError("The virtual server"));
    const matches = checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) });
    if (!matches.isOk) return matches;
    await deleteVirtualServerRow(transaction, virtualServerId);
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.virtual_server.deleted",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId },
    });
    if (!emitted.isOk) return emitted;
    return ok(undefined);
  });
  if (!deleted.isOk) return deleted;
  return ok({ status: 204 });
}
