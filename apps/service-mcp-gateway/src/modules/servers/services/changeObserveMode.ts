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
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { observeModeUpdatesOf } from "./observeModeUpdatesOf.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";

/**
 * Switches a server's observe mode on (`observed: true`) or off with
 * `If-Match`, the observe-mode change of `updateServer`. Needs `mcp_gateway/server#approve`; a server that is
 * missing, of another tenant or that the caller may not approve is `404`.
 * Any status may be observed: observe mode widens only `tool#admit`, which
 * is built on `available`, so approval and every kill switch stay enforced.
 * A change writes `server#observed` for everyone in SpiceDB, or deletes
 * it, and emits `mcp-gateway.server.observe_mode_changed`. The current
 * value emits nothing and changes no version, but writes the relationships
 * again, so repeating a switch whose SpiceDB write was lost repairs it.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value and whether observe mode is to be on.
 * @returns The `200` result with the server's resource, or the `404`, `412` or write error.
 */
export async function changeObserveMode(
  context: IRequestContext,
  input: { readonly serverId: string; readonly ifMatch: string; readonly isObserved: boolean },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverApprove, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFoundError("The server"));
  const changed = await withTenantTransaction(context, (transaction) =>
    writeObserveMode(transaction, context.caller, input),
  );
  if (!changed.isOk) return changed;
  const { row, messageIds } = changed.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row) }));
}

/**
 * Switches the observe mode of the locked server row when `If-Match` matches, emits the change and queues the
 * relationships of the mode, also when it is unchanged.
 *
 * @param transaction - The tenant transaction to write in.
 * @param caller - The caller, the event's actor.
 * @param input - The server's ID, the `If-Match` value and whether observe mode is to be on.
 * @returns The server's row and the IDs of the queued relationship messages, or the `404`, `412` or write error.
 */
async function writeObserveMode(
  transaction: ITenantTransaction,
  caller: ICaller,
  input: { readonly serverId: string; readonly ifMatch: string; readonly isObserved: boolean },
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { serverId, isObserved } = input;
  const current = await findServer(transaction, { serverId, shouldLock: true });
  if (current === undefined) return err(notFoundError("The server"));
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(current)),
  });
  if (!matches.isOk) return matches;
  const isUnchanged = current.isObserved === isObserved;
  const updated = isUnchanged
    ? ok(current)
    : await updateServerRow(transaction, { serverId, changes: { isObserved } });
  if (!updated.isOk) return updated;
  const outbox = outboxTransactionOf(transaction);
  if (!isUnchanged) {
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.observe_mode_changed",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId, isObserved },
    });
    if (!emitted.isOk) return emitted;
  }
  const messageIds = await queueRelationshipChanges(outbox, {
    tenantId: caller.tenantId,
    serverId,
    writes: observeModeUpdatesOf({ tenantId: caller.tenantId, serverId, isObserved }),
    removedToolIds: [],
    isServerRemoved: false,
    isApprovalWithdrawn: false,
  });
  return ok({ row: updated.value, messageIds });
}
