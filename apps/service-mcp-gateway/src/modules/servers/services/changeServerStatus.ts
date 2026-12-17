import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { checkIfMatch, computeEtag, createResourceResult, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import type { settableServerStatuses } from "../serverConstants.ts";
import { serverStatusTransitionForbidden } from "../serverStatusTransitionForbidden.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/** The status each settable status may be set from. */
const ALLOWED_FROM: Readonly<Record<(typeof settableServerStatuses)[number], string>> = {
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
 */
export async function changeServerStatus(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly status: (typeof settableServerStatuses)[number];
    readonly reason: string | undefined;
  },
): Promise<OperationResult> {
  const { serverId, status } = input;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverApprove, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const { caller } = context;
  const changed = await withTenantTransactionThrowing(context, async (transaction) => {
    const current = await findServer(transaction, { serverId, lock: true });
    if (current === undefined) return undefined;
    orHttpError(
      checkIfMatch({ ifMatch: input.ifMatch, currentEtag: computeEtag(serverResourceOf(current)) }),
    );
    if (current.status === status) return { row: current, messageIds: [] };
    if (current.status !== ALLOWED_FROM[status])
      throw serverStatusTransitionForbidden(current.status, status);
    const row = await updateServerRow(transaction, {
      serverId,
      changes: { status, statusReason: input.reason ?? null },
    });
    const outbox = outboxTransactionOf(transaction);
    const blocked = status === "blocked";
    await gatewayOutbox.emitEvent(outbox, {
      type: blocked ? "mcp-gateway.server.blocked" : "mcp-gateway.server.unblocked",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId },
    });
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: blocked ? [] : approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds: [] }),
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: blocked,
    });
    return { row, messageIds };
  });
  if (changed === undefined) throw fundusErrorOf(notFoundError("The server"));
  await applyRelationships(context, changed.messageIds);
  return createResourceResult({ status: 200, resource: serverResourceOf(changed.row) });
}
