import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  checkIfMatch,
  computeEtag,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { APPROVAL_REASONS } from "../../../constants/APPROVAL_REASONS.ts";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ICaller } from "../../../interfaces/ICaller.ts";
import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { deleteServerRow } from "../repositories/deleteServerRow.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { settleServerSecrets } from "./settleServerSecrets.ts";

/**
 * `deleteServer`: removes a server and its tools with `If-Match`. Needs
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. In one tenant transaction the
 * rows go, the open approval requests of it and its tools are withdrawn (decided requests stay as
 * the record of who decided), `mcp-gateway.server.removed` is emitted and every relationship
 * of its tools and of the server is queued for deletion, grants and
 * states included, so nothing of it stays in SpiceDB. Afterwards the bindings of its secrets end at the platform.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID and the `If-Match` value.
 * @returns The `204` result, or the `404`, `412` or write error.
 */
export async function deleteServer(
  context: IRequestContext,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const removed = await withTenantTransaction(context, (transaction) =>
    removeServer(transaction, context.caller, input),
  );
  if (!removed.isOk) return removed;
  const { row, messageIds } = removed.value;
  await applyRelationships(context, messageIds);
  await settleServerSecrets(context, row);
  return ok({ status: 204 });
}

/**
 * Deletes the locked server with its tools when `If-Match` matches, withdraws the open requests of both, emits
 * `mcp-gateway.server.removed` and queues the removal of their relationships.
 *
 * @param transaction - The tenant transaction to write in.
 * @param caller - The caller, the actor of the withdrawals and the event.
 * @param input - The server's ID and the `If-Match` value.
 * @returns The removed row and the IDs of the queued relationship messages, or the `404`, `412` or write error.
 */
async function removeServer(
  transaction: ITenantTransaction,
  caller: ICaller,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { serverId } = input;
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
  const withdrawn = await withdrawApprovals(transaction, actor, {
    serverId,
    toolIds: tools.map((tool) => tool.id),
  });
  if (!withdrawn.isOk) return withdrawn;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.server.removed",
    actor,
    data: { serverId },
  });
  if (!emitted.isOk) return emitted;
  const messageIds = await queueRelationshipChanges(outbox, {
    tenantId: caller.tenantId,
    serverId,
    writes: [],
    removedToolIds: tools.map((tool) => tool.id),
    isServerRemoved: true,
    isApprovalWithdrawn: false,
  });
  return ok({ row: current, messageIds });
}

/**
 * Withdraws the open requests of a removed server and of its tools.
 *
 * @param transaction - The tenant transaction to write in.
 * @param actor - Who removed the server.
 * @param input - The server's ID and its tools' IDs.
 * @returns Nothing, or the error of withdrawing a request.
 */
async function withdrawApprovals(
  transaction: ITenantTransaction,
  actor: ICallerPrincipal,
  input: { readonly serverId: string; readonly toolIds: readonly string[] },
): Promise<IResult<void, IRequestError>> {
  const subjects = [
    { subjectType: "servers", subjectId: input.serverId },
    ...input.toolIds.map((toolId) => ({ subjectType: "tools", subjectId: toolId })),
  ];
  for (const subject of subjects) {
    const withdrawn = await withdrawOpenApproval(transaction, {
      ...subject,
      actor,
      reason: APPROVAL_REASONS.serverRemoved,
    });
    if (!withdrawn.isOk) return withdrawn;
  }
  return ok(undefined);
}
