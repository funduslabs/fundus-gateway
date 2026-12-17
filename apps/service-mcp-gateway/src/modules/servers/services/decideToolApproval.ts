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
  type ToolApprovalSnapshot,
} from "../../approvals/index.ts";
import { findServer } from "../repositories/findServer.ts";
import { findTool } from "../repositories/findTool.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { rejectTool } from "../repositories/rejectTool.ts";
import { toolSchemaTooLarge } from "../toolSchemaTooLarge.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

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
): Promise<OperationResult> {
  const { approvalId } = input;
  const found = await withTenantTransactionThrowing(context, (transaction) =>
    findApproval(transaction, { approvalId }),
  );
  if (found?.subjectType !== "tools") throw fundusErrorOf(notFoundError("The approval"));
  const { serverId } = found.snapshot as ToolApprovalSnapshot;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverApprove, serverId))) {
    throw fundusErrorOf(notFoundError("The approval"));
  }
  const toolId = found.subjectId;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const decided = await withTenantTransactionThrowing(context, async (transaction) => {
    // Server, tool, request: the order every change of a tool locks them in.
    await findServer(transaction, { serverId, lock: true });
    const tool = await findTool(transaction, toolId, { lock: true });
    const row = await findApproval(transaction, { approvalId, lock: true });
    if (row === undefined) return undefined;
    const { row: approval, change } = await decideApproval(transaction, {
      row,
      approver: actor,
      outcome: input.outcome,
      reason: input.reason,
    });
    if (change.kind !== "approved" && change.kind !== "rejected") return { approval, messageIds: [] };
    const { current } = approval.snapshot as ToolApprovalSnapshot;
    // An open request always names the listed definition; a newer one withdrew it.
    if (tool === undefined || tool.definitionHash !== current.definitionHash) {
      throw new Error(`The approval ${approvalId} names a definition its tool no longer has.`);
    }
    const approved = change.kind === "approved";
    if (approved && !isPinnableDefinition(tool.definition)) throw toolSchemaTooLarge(tool.name);
    if (approved) await pinTools(transaction, [toolId]);
    else await rejectTool(transaction, toolId);
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: approved ? "mcp-gateway.tool.approved" : "mcp-gateway.tool.rejected",
      actor,
      data: { serverId, toolId, definitionHash: current.definitionHash, approvalId },
    });
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: approved ? approvalUpdatesOf({ tenantId: caller.tenantId, toolIds: [toolId] }) : [],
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
