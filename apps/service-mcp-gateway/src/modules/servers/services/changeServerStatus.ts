import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ICaller } from "../../../interfaces/ICaller.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import type { SETTABLE_SERVER_STATUSES } from "../constants/SETTABLE_SERVER_STATUSES.ts";
import { serverStatusTransitionForbidden } from "../errors/serverStatusTransitionForbidden.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";

/** The status each settable status may be set from. */
const ALLOWED_FROM: Readonly<Record<(typeof SETTABLE_SERVER_STATUSES)[number], string>> = {
  blocked: "approved",
  approved: "blocked",
};

/**
 * Blocks an approved server (`status: blocked`) or unblocks a blocked one
 * (`status: approved`) with `If-Match`, the status change of
 * `updateServer`. Needs `mcp_gateway/server#approve`; a
 * server that is missing, of another tenant or that the caller may not
 * approve is `404`. Any other transition is `409`
 * `server_status_transition_forbidden`; the current status changes
 * nothing. The `reason` is kept as the server's `statusReason`, never in
 * the event. Blocking withdraws `server#approved` in SpiceDB and emits
 * `mcp-gateway.server.blocked`, unblocking writes it again and emits
 * `mcp-gateway.server.unblocked`; the approval of the tools stays, so an
 * unblocked server offers what it offered before.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value, the new status and the optional reason.
 * @returns The `200` result with the server's resource, or the `404`, `409`, `412` or write error.
 */
export async function changeServerStatus(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly status: (typeof SETTABLE_SERVER_STATUSES)[number];
    readonly reason: string | undefined;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverApprove, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const changed = await withTenantTransaction(context, (transaction) =>
    writeServerStatus(transaction, context.caller, input),
  );
  if (!changed.isOk) return changed;
  const { row, messageIds } = changed.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row) }));
}

/**
 * Writes the new status of the locked server when `If-Match` matches and the transition is allowed, emits the
 * change and queues the relationships it changes; the current status changes nothing.
 *
 * @param transaction - The tenant transaction to write in.
 * @param caller - The caller, the event's actor.
 * @param input - The server's ID, the `If-Match` value, the new status and the optional reason.
 * @returns The server's row and the IDs of the queued relationship messages, or the `404`, `409`, `412` or write error.
 */
async function writeServerStatus(
  transaction: ITenantTransaction,
  caller: ICaller,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly status: (typeof SETTABLE_SERVER_STATUSES)[number];
    readonly reason: string | undefined;
  },
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { serverId, status } = input;
  const current = await findServer(transaction, { serverId, shouldLock: true });
  if (current === undefined) return err(notFoundError("The server"));
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(current)),
  });
  if (!matches.isOk) return matches;
  if (current.status === status) return ok({ row: current, messageIds: [] });
  if (current.status !== ALLOWED_FROM[status]) {
    return err(serverStatusTransitionForbidden(current.status, status));
  }
  const rowWritten = await updateServerRow(transaction, {
    serverId,
    changes: { status, statusReason: input.reason ?? null },
  });
  if (!rowWritten.isOk) return rowWritten;
  const messageIds = await announceStatus(transaction, caller, { serverId, isBlocked: status === "blocked" });
  if (!messageIds.isOk) return messageIds;
  return ok({ row: rowWritten.value, messageIds: messageIds.value });
}

/**
 * Emits `mcp-gateway.server.blocked` or `mcp-gateway.server.unblocked` and queues the relationships: blocking
 * withdraws the server's approval in SpiceDB, unblocking writes it again.
 *
 * @param transaction - The tenant transaction to write in.
 * @param caller - The caller, the event's actor.
 * @param input - The server's ID and whether it is blocked now.
 * @returns The IDs of the queued relationship messages, or the error of the event.
 */
async function announceStatus(
  transaction: ITenantTransaction,
  caller: ICaller,
  input: { readonly serverId: string; readonly isBlocked: boolean },
): Promise<IResult<string[], IRequestError>> {
  const { serverId, isBlocked } = input;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: isBlocked ? "mcp-gateway.server.blocked" : "mcp-gateway.server.unblocked",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { serverId },
  });
  if (!emitted.isOk) return emitted;
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: isBlocked ? [] : approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds: [] }),
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: isBlocked,
    }),
  );
}
