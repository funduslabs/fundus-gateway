import { err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IApprovalDecisionArgs } from "../../../interfaces/IApprovalDecisionArgs.ts";
import { approvalResourceOf } from "../../../services/approvalResourceOf.ts";
import { decideApproval } from "../../../services/decideApproval.ts";
import { findApproval } from "../../../repositories/findApproval.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import { serverStatusTransitionForbidden } from "../errors/serverStatusTransitionForbidden.ts";
import { toolSchemaTooLarge } from "../errors/toolSchemaTooLarge.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";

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
 *
 * @param context - The request, with the caller who decides and whose permission on the server is checked.
 * @param input - The approval request's ID, the outcome and the reason, required for a rejection.
 * @returns The `200` result with the decided request, or the `404`, `409`, `422` or write error.
 */
export async function decideServerApproval(
  context: IRequestContext,
  input: IApprovalDecisionArgs,
): Promise<IResult<OperationResult, RequestError>> {
  const { approvalId } = input;
  const notFound = notFoundError("The approval");
  const read = await withTenantTransaction(context, async (transaction) =>
    ok(await findApproval(transaction, { approvalId })),
  );
  if (!read.isOk) return read;
  const found = read.value;
  if (found?.subjectType !== "servers") return err(notFound);
  const serverId = found.subjectId;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverApprove, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFound);
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransaction(context, async (transaction) => {
    // The server first, as every change of a server locks it before its approval request.
    const server = await findServer(transaction, { serverId, shouldLock: true });
    const row = await findApproval(transaction, { approvalId, shouldLock: true });
    if (row === undefined) return err(notFound);
    const decision = await decideApproval(transaction, {
      row,
      approver: actor,
      outcome: input.outcome,
      reason: input.reason,
    });
    if (!decision.isOk) return decision;
    const { row: approval, change } = decision.value;
    // An open request always has a server waiting for it; the request was closed when it changed.
    if (server === undefined) return ok(undefined);
    if (server.status !== "pending_approval") {
      return err(serverStatusTransitionForbidden(server.status, change.kind));
    }
    // With more than one required approval, a recorded approval changes nothing of the server yet.
    if (change.kind !== "approved" && change.kind !== "rejected") return ok({ approval, messageIds: [] });
    const isApproved = change.kind === "approved";
    // Only what the approver saw is pinned: a tool whose definition differs from the request's stays unapproved.
    const seen = new Map(
      "tools" in approval.snapshot
        ? approval.snapshot.tools.map((tool) => [tool.id, tool.definitionHash] as const)
        : [],
    );
    const covered = isApproved
      ? (await findServerTools(transaction, serverId)).filter(
          (tool) => seen.get(tool.id) === tool.definitionHash,
        )
      : [];
    const unpinnable = covered.find((tool) => !isPinnableDefinition(tool.definition));
    if (unpinnable !== undefined) return err(toolSchemaTooLarge(unpinnable.name));
    const toolIds = covered.map((tool) => tool.id);
    const decided = await updateServerRow(transaction, { serverId, changes: { status: change.kind } });
    if (!decided.isOk) return decided;
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: isApproved ? "mcp-gateway.server.approved" : "mcp-gateway.server.rejected",
      actor,
      data: isApproved
        ? { serverId, approvalId, isSelfApproved: change.decision?.byRequester === true }
        : { serverId, approvalId },
    });
    if (!emitted.isOk) return emitted;
    // A tool added since needs its own approval.
    await pinTools(transaction, toolIds);
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: isApproved ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds }) : [],
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    });
    return ok({ approval, messageIds });
  });
  if (!decided.isOk) return decided;
  if (decided.value === undefined) return err(notFound);
  const { approval, messageIds } = decided.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: approvalResourceOf(approval) }));
}
