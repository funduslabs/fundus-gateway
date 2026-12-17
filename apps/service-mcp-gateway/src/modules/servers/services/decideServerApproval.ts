import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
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
import { pinTools } from "../repositories/pinTools.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { serverStatusTransitionForbidden } from "../serverStatusTransitionForbidden.ts";
import { toolSchemaTooLarge } from "../toolSchemaTooLarge.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `approveApproval` and `rejectApproval` of a server's approval request. Needs `mcp_gateway/server#approve` on the server; an
 * approval that is missing, of another tenant or whose server the caller
 * may not approve is `404`. The server and then the request are locked, the
 * decision is recorded with `@fundusstack/approvals` (`409` once the request
 * is closed) and, in the same transaction, an approval makes the server
 * `approved`, pins the definitions of the tools of its snapshot whose
 * listed hash is still the request's (a schema above the
 * limits for tool schemas is `422` `tool_schema_too_large`), writes `approved` on it and on those tools and emits
 * `mcp-gateway.server.approved`; a rejection makes it `rejected` and
 * emits `mcp-gateway.server.rejected`. Returns the decided request.
 */
export async function decideServerApproval(
  context: RequestContext,
  input: ApprovalDecisionInput,
): Promise<OperationResult> {
  const { approvalId } = input;
  const found = await withTenantTransactionThrowing(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  if (found?.subjectType !== "servers") throw fundusErrorOf(notFoundError("The approval"));
  const serverId = found.subjectId;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverApprove, serverId))) {
    throw fundusErrorOf(notFoundError("The approval"));
  }
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransactionThrowing(context, async (transaction) => {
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
    const approved = change.kind === "approved";
    // Only what the approver saw is pinned: a tool whose definition differs from the request's stays unapproved.
    const seen = new Map(
      "tools" in approval.snapshot
        ? approval.snapshot.tools.map((tool) => [tool.id, tool.definitionHash] as const)
        : [],
    );
    const covered = approved
      ? (await findServerTools(transaction, serverId)).filter(
          (tool) => seen.get(tool.id) === tool.definitionHash,
        )
      : [];
    const unpinnable = covered.find((tool) => !isPinnableDefinition(tool.definition));
    if (unpinnable !== undefined) throw toolSchemaTooLarge(unpinnable.name);
    const toolIds = covered.map((tool) => tool.id);
    await updateServerRow(transaction, { serverId, changes: { status: change.kind } });
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: approved ? "mcp-gateway.server.approved" : "mcp-gateway.server.rejected",
      actor,
      data: approved
        ? { serverId, approvalId, selfApproved: change.decision?.byRequester === true }
        : { serverId, approvalId },
    });
    // A tool added since needs its own approval.
    await pinTools(transaction, toolIds);
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: approved ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds }) : [],
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return { approval, messageIds };
  });
  if (decided === undefined) throw fundusErrorOf(notFoundError("The approval"));
  await applyRelationships(context, decided.messageIds);
  return createResourceResult({ status: 200, resource: approvalResourceOf(decided.approval) });
}
