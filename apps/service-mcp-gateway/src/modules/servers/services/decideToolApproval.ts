import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IApprovalDecisionArgs } from "../../../interfaces/IApprovalDecisionArgs.ts";
import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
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
 * request are locked, the decision is recorded with `@fundusstack/server-sdk/approvals`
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
): Promise<IResult<IOperationResult, IRequestError>> {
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
  const decided = await withTenantTransaction(context, (transaction) =>
    recordToolDecision(transaction, context, { ...input, serverId, toolId: found.subjectId }),
  );
  if (!decided.isOk) return decided;
  if (decided.value === undefined) return err(notFound);
  const { approval, messageIds } = decided.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: approvalResourceOf(approval) }));
}

/**
 * Records the decision with the server, the tool and then the request locked and, once it is final, applies it to
 * the tool.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who decides.
 * @param input - The approval request's ID, the outcome, the reason and the IDs of the server and the tool.
 * @returns The decided request and the IDs of the queued relationship messages, or the `404`, `409`, `422` or write
 *   error.
 */
async function recordToolDecision(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: IApprovalDecisionArgs & { readonly serverId: string; readonly toolId: string },
): Promise<IResult<{ readonly approval: IApprovalRow; readonly messageIds: string[] }, IRequestError>> {
  const { approvalId, serverId, toolId } = input;
  const { principal } = context.caller;
  // Server, tool, request: the order every change of a tool locks them in.
  await findServer(transaction, { serverId, shouldLock: true });
  const tool = await findTool(transaction, toolId, { shouldLock: true });
  const row = await findApproval(transaction, { approvalId, shouldLock: true });
  if (row === undefined) return err(notFoundError("The approval"));
  const decision = await decideApproval(transaction, {
    row,
    approver: { type: principal.type, id: principal.id },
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
  const messageIds = await applyToolDecision(transaction, context, {
    ...input,
    tool,
    definitionHash: current.definitionHash,
    isApproved: change.kind === "approved",
  });
  return messageIds.isOk ? ok({ approval, messageIds: messageIds.value }) : messageIds;
}

/**
 * Applies a final decision to the tool: an approval pins the request's definition, a rejection rejects the tool; the
 * event is emitted and the relationships queued.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who decides.
 * @param input - The IDs of the request, server and tool, the locked tool, the request's definition hash and the
 *   outcome.
 * @returns The IDs of the queued relationship messages, or the `422` or write error.
 */
async function applyToolDecision(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: {
    readonly approvalId: string;
    readonly serverId: string;
    readonly toolId: string;
    readonly tool: IToolRow;
    readonly definitionHash: string;
    readonly isApproved: boolean;
  },
): Promise<IResult<string[], IRequestError>> {
  const { approvalId, serverId, toolId, tool, isApproved } = input;
  const { caller } = context;
  if (isApproved && !isPinnableDefinition(tool.definition)) return err(toolSchemaTooLarge(tool.name));
  if (isApproved) await pinTools(transaction, [toolId]);
  else await rejectTool(transaction, toolId);
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: isApproved ? "mcp-gateway.tool.approved" : "mcp-gateway.tool.rejected",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { serverId, toolId, definitionHash: input.definitionHash, approvalId },
  });
  if (!emitted.isOk) return emitted;
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: isApproved ? approvalUpdatesOf({ tenantId: caller.tenantId, toolIds: [toolId] }) : [],
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    }),
  );
}
