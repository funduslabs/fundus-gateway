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
import type { IServerDecision } from "../interfaces/IServerDecision.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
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
 * decision is recorded with `@fundusstack/server-sdk/approvals` (`409` once the request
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
): Promise<IResult<IOperationResult, IRequestError>> {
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
  const decided = await withTenantTransaction(context, (transaction) =>
    recordServerDecision(transaction, context, { ...input, serverId }),
  );
  if (!decided.isOk) return decided;
  if (decided.value === undefined) return err(notFound);
  const { approval, messageIds } = decided.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: approvalResourceOf(approval) }));
}

/**
 * Records the decision with the server and then the request locked and, once it is final, applies it to the server.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who decides.
 * @param input - The approval request's ID, the outcome, the reason and the server's ID.
 * @returns The decided request and the IDs of the queued relationship messages; undefined without the server.
 */
async function recordServerDecision(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: IApprovalDecisionArgs & { readonly serverId: string },
): Promise<
  IResult<{ readonly approval: IApprovalRow; readonly messageIds: string[] } | undefined, IRequestError>
> {
  const { approvalId, serverId } = input;
  const { principal } = context.caller;
  // The server first, as every change of a server locks it before its approval request.
  const server = await findServer(transaction, { serverId, shouldLock: true });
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
  // An open request always has a server waiting for it; the request was closed when it changed.
  if (server === undefined) return ok(undefined);
  if (server.status !== "pending_approval") {
    return err(serverStatusTransitionForbidden(server.status, change.kind));
  }
  // With more than one required approval, a recorded approval changes nothing of the server yet.
  if (change.kind !== "approved" && change.kind !== "rejected") return ok({ approval, messageIds: [] });
  const isSelfApproved = change.decision?.isByRequester === true;
  const messageIds = await applyServerDecision(transaction, context, {
    serverId,
    approvalId,
    approval,
    kind: change.kind,
    isSelfApproved,
  });
  return messageIds.isOk ? ok({ approval, messageIds: messageIds.value }) : messageIds;
}

/**
 * Applies a final decision to the server: an approval pins the tools the approver saw, a rejection none; the
 * server's status is written, the event emitted and the relationships queued.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who decides.
 * @param input - The server's and the request's IDs, the decided request, the outcome and whether the requester
 *   approved it.
 * @returns The IDs of the queued relationship messages, or the `422` or write error.
 */
async function applyServerDecision(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: IServerDecision,
): Promise<IResult<string[], IRequestError>> {
  const { serverId, approvalId, approval, kind } = input;
  const { caller } = context;
  const isApproved = kind === "approved";
  const pinned = isApproved ? await pinnedToolIdsOf(transaction, serverId, approval) : ok([]);
  if (!pinned.isOk) return pinned;
  const decided = await updateServerRow(transaction, { serverId, changes: { status: kind } });
  if (!decided.isOk) return decided;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: isApproved ? "mcp-gateway.server.approved" : "mcp-gateway.server.rejected",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: isApproved
      ? { serverId, approvalId, isSelfApproved: input.isSelfApproved }
      : { serverId, approvalId },
  });
  if (!emitted.isOk) return emitted;
  // A tool added since needs its own approval.
  await pinTools(transaction, pinned.value);
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: isApproved
        ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds: pinned.value })
        : [],
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    }),
  );
}

/**
 * The IDs of the server's tools whose listed definition is the one the approver saw in the request's snapshot.
 *
 * @param transaction - The tenant transaction to read in.
 * @param serverId - The server's ID.
 * @param approval - The decided request.
 * @returns The IDs of the tools to pin, or `422` `tool_schema_too_large` when one of them cannot be pinned.
 */
async function pinnedToolIdsOf(
  transaction: ITenantTransaction,
  serverId: string,
  approval: IApprovalRow,
): Promise<IResult<string[], IRequestError>> {
  // Only what the approver saw is pinned: a tool whose definition differs from the request's stays unapproved.
  const seen = new Map(
    "tools" in approval.snapshot
      ? approval.snapshot.tools.map((tool) => [tool.id, tool.definitionHash] as const)
      : [],
  );
  const covered = (await findServerTools(transaction, serverId)).filter(
    (tool) => seen.get(tool.id) === tool.definitionHash,
  );
  const unpinnable = covered.find((tool) => !isPinnableDefinition(tool.definition));
  if (unpinnable !== undefined) return err(toolSchemaTooLarge(unpinnable.name));
  return ok(covered.map((tool) => tool.id));
}
