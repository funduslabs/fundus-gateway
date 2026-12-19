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
import { findTool } from "../../../repositories/findTool.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { rejectTool } from "../repositories/rejectTool.ts";
import { toolSchemaTooLarge } from "../errors/toolSchemaTooLarge.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";

/**
 * `approveApproval` and `rejectApproval` of a tool's approval request. Needs `mcp_gateway/server#approve` on the tool's server;
 * an approval that is missing, of another tenant or whose server the
 * caller may not approve is `404`. The server, the tool and then the
 * request are locked, the decision is recorded with `@fundusstack/approvals`
 * (`409` once the request is closed: a newer definition withdraws it) and,
 * in the same transaction, an approval pins the definition of the request
 * (`422` `tool_schema_too_large` above the limits for tool schemas),
 * makes the tool `approved`, writes `approved` on it in SpiceDB and emits
 * `mcp-gateway.tool.approved`; a rejection makes it `rejected` and emits
 * `mcp-gateway.tool.rejected`. The server's status does not change.
 * Returns the decided request.
 *
 * @param context - The request, with the caller who decides and whose permission on the server is checked.
 * @param input - The approval request's ID, the outcome and the reason, required for a rejection.
 * @returns The `200` result with the decided request, or the `404`, `409`, `422` or write error.
 */
export async function decideToolApproval(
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
  // A tool's request holds a tool's snapshot, the only one with a `current` definition.
  if (found?.subjectType !== "tools" || !("current" in found.snapshot)) return err(notFound);
  const { serverId } = found.snapshot;
  const permitted = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverApprove, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFound);
  const toolId = found.subjectId;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransaction(context, async (transaction) => {
    // Server, tool, request: the order every change of a tool locks them in.
    await findServer(transaction, { serverId, shouldLock: true });
    const tool = await findTool(transaction, toolId, { shouldLock: true });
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
    if (change.kind !== "approved" && change.kind !== "rejected") return ok({ approval, messageIds: [] });
    const current = "current" in approval.snapshot ? approval.snapshot.current : undefined;
    // An open request always names the listed definition; a newer one withdrew it.
    if (tool === undefined || current === undefined || tool.definitionHash !== current.definitionHash) {
      return err(
        requestErrorOf(new Error(`The approval ${approvalId} names a definition its tool no longer has.`)),
      );
    }
    const isApproved = change.kind === "approved";
    if (isApproved && !isPinnableDefinition(tool.definition)) return err(toolSchemaTooLarge(tool.name));
    if (isApproved) await pinTools(transaction, [toolId]);
    else await rejectTool(transaction, toolId);
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: isApproved ? "mcp-gateway.tool.approved" : "mcp-gateway.tool.rejected",
      actor,
      data: { serverId, toolId, definitionHash: current.definitionHash, approvalId },
    });
    if (!emitted.isOk) return emitted;
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: isApproved ? approvalUpdatesOf({ tenantId: caller.tenantId, toolIds: [toolId] }) : [],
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
