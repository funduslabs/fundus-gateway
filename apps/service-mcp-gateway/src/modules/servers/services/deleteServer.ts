import { err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, type OperationResult, type RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { deleteServerRow } from "../repositories/deleteServerRow.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";

/**
 * `deleteServer`: removes a server and its tools with `If-Match`. Needs
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. In one tenant transaction the
 * rows go, the open approval requests of it and its tools are withdrawn (decided requests stay as
 * the record of who decided), `mcp-gateway.server.removed` is emitted and every relationship
 * of its tools and of the server is queued for deletion, grants and
 * states included, so nothing of it stays in SpiceDB.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID and the `If-Match` value.
 * @returns The `204` result, or the `404`, `412` or write error.
 */
export async function deleteServer(
  context: IRequestContext,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<IResult<OperationResult, RequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const { caller } = context;
  const queued = await withTenantTransaction(context, async (transaction) => {
    const current = await findServer(transaction, { serverId, shouldLock: true });
    if (current === undefined) return err(notFoundError("The server"));
    const matches = checkIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(serverResourceOf(current)),
    });
    if (!matches.isOk) return matches;
    const tools = await findServerTools(transaction, serverId);
    await deleteServerRow(transaction, serverId);
    const actor = { type: caller.principal.type, id: caller.principal.id };
    const subjects = [
      { subjectType: "servers", subjectId: serverId },
      ...tools.map((tool) => ({ subjectType: "tools", subjectId: tool.id })),
    ];
    for (const subject of subjects) {
      const withdrawn = await withdrawOpenApproval(transaction, {
        ...subject,
        actor,
        reason: "The server was removed.",
      });
      if (!withdrawn.isOk) return withdrawn;
    }
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.removed",
      actor,
      data: { serverId },
    });
    if (!emitted.isOk) return emitted;
    return ok(
      await queueRelationshipChanges(outbox, {
        tenantId: caller.tenantId,
        serverId,
        writes: [],
        removedToolIds: tools.map((tool) => tool.id),
        isServerRemoved: true,
        isApprovalWithdrawn: false,
      }),
    );
  });
  if (!queued.isOk) return queued;
  await applyRelationships(context, queued.value);
  return ok({ status: 204 });
}
