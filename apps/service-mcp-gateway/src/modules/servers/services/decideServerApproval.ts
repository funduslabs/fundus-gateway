import { eventPrefix, objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import {
  type ApprovalDecisionInput,
  approvalResourceOf,
  decideApproval,
  findApproval,
} from "../../approvals/index.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { serverStatusTransitionForbidden } from "../serverStatusTransitionForbidden.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";

/**
 * `approveApproval` and `rejectApproval` of a server's approval request
 * (ADR 0009 §2). Needs `mcp_gateway/server#approve` on the server; an
 * approval that is missing, of another tenant or whose server the caller
 * may not approve is `404`. The server and then the request are locked, the
 * decision is recorded with `@funduslabs/approvals` (`409` once the request
 * is closed) and, in the same transaction, an approval makes the server
 * `approved`, writes `approved` on it and on the tools of its snapshot and
 * emits `mcp_gateway.server_approved`; a rejection makes it `rejected` and
 * emits `mcp_gateway.server_rejected`. Returns the decided request.
 */
export async function decideServerApproval(
  context: RequestContext,
  input: ApprovalDecisionInput,
): Promise<OperationResult> {
  const { approvalId } = input;
  const found = await withTenantTransaction(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  if (found?.subjectType !== "servers") throw notFoundError("The approval");
  const serverId = found.subjectId;
  if (!(await holdsObjectPermission(context, objectPermissions.serverApprove, serverId))) {
    throw notFoundError("The approval");
  }
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransaction(context, async (transaction) => {
    // The server first, as every change of a server locks it before its approval request.
    const server = await findServer(transaction, { serverId, lock: true });
    const row = await findApproval(transaction, { approvalId, lock: true });
    if (row === undefined) return undefined;
    const { row: approval, change } = await decideApproval(transaction, {
      row,
      approver: actor,
      outcome: input.outcome,
      reason: input.reason,
    });
    // An open request always has a server waiting for it; the request was closed when it changed.
    if (server === undefined) return undefined;
    if (server.status !== "pending_approval")
      throw serverStatusTransitionForbidden(server.status, change.kind);
    // With more than one required approval, a recorded approval changes nothing of the server yet.
    if (change.kind !== "approved" && change.kind !== "rejected") return { approval, messageIds: [] };
    await updateServerRow(transaction, { serverId, changes: { status: change.kind } });
    const outbox = outboxTransactionOf(transaction);
    const approved = change.kind === "approved";
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.${approved ? "server_approved" : "server_rejected"}`,
      actor,
      data: approved
        ? { serverId, approvalId, selfApproved: change.decision?.byRequester === true }
        : { serverId, approvalId },
    });
    // Only the tools the approver saw are approved; a tool added since needs its own approval (FUN-72).
    const covered = new Set(approval.snapshot.tools.map((tool) => tool.id));
    const toolIds = (await findServerTools(transaction, serverId))
      .map((tool) => tool.id)
      .filter((id) => covered.has(id));
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: approved ? approvalUpdatesOf({ serverId, toolIds }) : [],
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return { approval, messageIds };
  });
  if (decided === undefined) throw notFoundError("The approval");
  await applyRelationships(context, decided.messageIds);
  return createResourceResult({ status: 200, resource: approvalResourceOf(decided.approval) });
}
