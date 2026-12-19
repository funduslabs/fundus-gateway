import { err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import type { ApprovalDecisionInput } from "../../approvals/interfaces/ApprovalDecisionInput.ts";
import { approvalResourceOf } from "../../approvals/mappers/approvalResourceOf.ts";
import { decideApproval } from "../../approvals/services/decideApproval.ts";
import { findApproval } from "../../approvals/repositories/findApproval.ts";
import type { ToolApprovalSnapshot } from "../../approvals/interfaces/ApprovalSnapshot.ts";
import { findServer } from "../repositories/findServer.ts";
import { findTool } from "../repositories/findTool.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { rejectTool } from "../repositories/rejectTool.ts";
import { toolSchemaTooLarge } from "../toolSchemaTooLarge.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";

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
 */
export async function decideToolApproval(
  context: RequestContext,
  input: ApprovalDecisionInput,
): Promise<IResult<OperationResult, RequestError>> {
  const { approvalId } = input;
  const notFound = notFoundError("The approval");
  const read = await withTenantTransaction(context, async (transaction) =>
    ok(await findApproval(transaction, { approvalId })),
  );
  if (!read.isOk) return read;
  const found = read.value;
  if (found?.subjectType !== "tools") return err(notFound);
  const { serverId } = found.snapshot as ToolApprovalSnapshot;
  const permitted = await holdsObjectPermission(context, objectPermissions.serverApprove, serverId);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) return err(notFound);
  const toolId = found.subjectId;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransaction(context, async (transaction) => {
    // Server, tool, request: the order every change of a tool locks them in.
    await findServer(transaction, { serverId, lock: true });
    const tool = await findTool(transaction, toolId, { lock: true });
    const row = await findApproval(transaction, { approvalId, lock: true });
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
    const { current } = approval.snapshot as ToolApprovalSnapshot;
    // An open request always names the listed definition; a newer one withdrew it.
    if (tool === undefined || tool.definitionHash !== current.definitionHash) {
      return err(
        requestErrorOf(new Error(`The approval ${approvalId} names a definition its tool no longer has.`)),
      );
    }
    const approved = change.kind === "approved";
    if (approved && !isPinnableDefinition(tool.definition)) return err(toolSchemaTooLarge(tool.name));
    if (approved) await pinTools(transaction, [toolId]);
    else await rejectTool(transaction, toolId);
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: approved ? "mcp-gateway.tool.approved" : "mcp-gateway.tool.rejected",
      actor,
      data: { serverId, toolId, definitionHash: current.definitionHash, approvalId },
    });
    if (!emitted.isOk) return emitted;
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: approved ? approvalUpdatesOf({ tenantId: caller.tenantId, toolIds: [toolId] }) : [],
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return ok({ approval, messageIds });
  });
  if (!decided.isOk) return decided;
  if (decided.value === undefined) return err(notFound);
  const { approval, messageIds } = decided.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: approvalResourceOf(approval) }));
}
