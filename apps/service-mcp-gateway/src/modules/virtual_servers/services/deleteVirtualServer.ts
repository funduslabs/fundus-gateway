import { checkIfMatch, computeEtag, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteVirtualServerRow } from "../repositories/deleteVirtualServerRow.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `deleteVirtualServer`: deletes a virtual server and its selection of
 * tools with `If-Match`; the servers and tools themselves stay. Needs
 * `mcp-gateway.manage_servers`; a virtual server that is missing or of
 * another tenant is `404`, and so is every one without the permission.
 * Emits `mcp-gateway.virtual_server.deleted` in the same transaction.
 */
export async function deleteVirtualServer(
  context: RequestContext,
  input: { readonly virtualServerId: string; readonly ifMatch: string },
): Promise<OperationResult> {
  const { virtualServerId } = input;
  if (!(await canManageVirtualServers(context))) throw fundusErrorOf(notFoundError("The virtual server"));
  const { caller } = context;
  const deleted = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId, lock: true });
    if (row === undefined) return false;
    const [current] = await virtualServerResourcesOf(transaction, [row], { lock: true });
    if (current === undefined) return false;
    orHttpError(checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) }));
    await deleteVirtualServerRow(transaction, virtualServerId);
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.virtual_server.deleted",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId },
    });
    return true;
  });
  if (!deleted) throw fundusErrorOf(notFoundError("The virtual server"));
  return { status: 204 };
}
