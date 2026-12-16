import { eventPrefix } from "@fundusstack/mcp-gateway-contracts";
import { assertIfMatch, computeEtag, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteVirtualServerRow } from "../repositories/deleteVirtualServerRow.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";

/**
 * `deleteVirtualServer`: deletes a virtual server and its selection of
 * tools with `If-Match`; the servers and tools themselves stay. Needs
 * `mcp-gateway.manage_servers`; a virtual server that is missing or of
 * another tenant is `404`, and so is every one without the permission.
 * Emits `mcp_gateway.virtual_server_deleted` in the same transaction.
 */
export async function deleteVirtualServer(
  context: RequestContext,
  input: { readonly virtualServerId: string; readonly ifMatch: string },
): Promise<OperationResult> {
  const { virtualServerId } = input;
  if (!(await canManageVirtualServers(context))) throw notFoundError("The virtual server");
  const { caller } = context;
  const deleted = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId, lock: true });
    if (row === undefined) return false;
    const [current] = await virtualServerResourcesOf(transaction, [row], { lock: true });
    if (current === undefined) return false;
    assertIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(current) });
    await deleteVirtualServerRow(transaction, virtualServerId);
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: `${eventPrefix}.virtual_server_deleted`,
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { virtualServerId },
    });
    return true;
  });
  if (!deleted) throw notFoundError("The virtual server");
  return { status: 204 };
}
