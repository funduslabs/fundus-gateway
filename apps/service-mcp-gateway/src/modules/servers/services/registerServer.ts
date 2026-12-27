import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { APPROVAL_REASONS } from "../../../constants/APPROVAL_REASONS.ts";
import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";
import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { INewTool } from "../../../interfaces/INewTool.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import { approvalSnapshotOf } from "../../../services/approvalSnapshotOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { decideApproval } from "../../../services/decideApproval.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { newToolsOf } from "../../../services/newToolsOf.ts";
import { openServerApproval } from "../../../services/openServerApproval.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import type { IRegisterServerArgs } from "../interfaces/IRegisterServerArgs.ts";
import { insertDefinitionCheck } from "../repositories/insertDefinitionCheck.ts";
import { insertServer } from "../repositories/insertServer.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { newServerOf } from "./newServerOf.ts";

/**
 * The writes of `createServer` in one tenant transaction: the server, its
 * tools, its definition checks, `mcp-gateway.server.registered` and the
 * creation of their SpiceDB objects. A discovered server gets an approval
 * request, approved on registration when the registering principal may
 * approve servers, the check of its definitions found nothing suspicious
 * and the tenant does not ask for a second person.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who registers and the definition check interval.
 * @param args - The server's ID, the registration, the discovery and whether the registrant approves it.
 * @returns The server's row and the IDs of the queued relationship messages, or the write error.
 */
export async function registerServer(
  transaction: ITenantTransaction,
  context: IRequestContext,
  args: IRegisterServerArgs,
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { serverId, discovery } = args;
  const { caller } = context;
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const inserted = await insertRegistration(transaction, context, args);
  if (!inserted.isOk) return inserted;
  const { row, tools } = inserted.value;
  const approved =
    discovery.kind === "discovered"
      ? await openRegistrationApproval(transaction, { row, tools, actor, canApprove: args.canApprove })
      : ok(undefined);
  if (!approved.isOk) return approved;
  const toolIds = tools.map((tool) => tool.id);
  const messageIds = await queueRelationshipChanges(outboxTransactionOf(transaction), {
    tenantId: caller.tenantId,
    serverId,
    writes: [
      ...creationUpdatesOf({ tenantId: caller.tenantId, serverId, shouldCreateServer: true, toolIds }),
      ...(approved.value === undefined
        ? []
        : approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds })),
    ],
    removedToolIds: [],
    isServerRemoved: false,
    isApprovalWithdrawn: false,
  });
  return ok({ row: approved.value ?? row, messageIds });
}

/**
 * Inserts the server, its tools and its definition checks and emits `mcp-gateway.server.registered`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller who registers and the definition check interval.
 * @param args - The server's ID, the registration and the discovery.
 * @returns The server's row and its tools, or the write error.
 */
async function insertRegistration(
  transaction: ITenantTransaction,
  context: IRequestContext,
  args: IRegisterServerArgs,
): Promise<IResult<{ readonly row: IServerRow; readonly tools: readonly INewTool[] }, IRequestError>> {
  const { serverId, discovery } = args;
  const { principal } = context.caller;
  const inserted = await insertServer(transaction, newServerOf(args, principal));
  if (!inserted.isOk) return inserted;
  const tools = discovery.kind === "discovered" ? newToolsOf(inserted.value, discovery.tools, new Set()) : [];
  await insertTools(transaction, tools);
  await insertDefinitionCheck(transaction, {
    serverId,
    intervalMs: context.config.definitionChecks.interval,
    isChecked: discovery.kind === "discovered",
  });
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.server.registered",
    actor: { type: principal.type, id: principal.id },
    data: { serverId },
  });
  return emitted.isOk ? ok({ row: inserted.value, tools }) : emitted;
}

/**
 * Whether the registrant may approve the new request at once: no definition has a finding, and the tenant does not
 * ask for a second person.
 *
 * @param approval - The request as it was opened.
 * @returns True if nothing needs another look or another person.
 */
function isDecidableByRequester(approval: IApprovalRow): boolean {
  return approval.findings?.length === 0 && approval.policy.separation === "none";
}

/**
 * Opens the approval request of a discovered server and approves it on registration when the registrant may and no
 * definition has a finding; a finding needs a person who looks at it and gives a reason, so the server waits, as it does
 * for a tenant that asks for a second person. With
 * more than one required approval, the registrant's approval is recorded and the server still waits.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The inserted row, its tools, the registrant and whether they approve it.
 * @returns The approved row, undefined while the server waits for approval, or the write error.
 */
async function openRegistrationApproval(
  transaction: ITenantTransaction,
  input: {
    readonly row: IServerRow;
    readonly tools: readonly INewTool[];
    readonly actor: ICallerPrincipal;
    readonly canApprove: boolean;
  },
): Promise<IResult<IServerRow | undefined, IRequestError>> {
  const { row, tools, actor } = input;
  const opened = await openServerApproval(transaction, {
    server: row,
    subjectType: "servers",
    subjectId: row.id,
    requester: actor,
    reason: APPROVAL_REASONS.serverRegistered,
    ...approvalSnapshotOf(row, tools),
  });
  if (!opened.isOk) return opened;
  const approval = opened.value;
  const decision =
    input.canApprove && isDecidableByRequester(approval)
      ? await decideApproval(transaction, {
          row: approval,
          approver: actor,
          outcome: "approved",
          reason: undefined,
        })
      : ok(undefined);
  if (!decision.isOk) return decision;
  const change = decision.value?.change;
  if (change?.kind !== "approved") return ok(undefined);
  return approveRegistered(transaction, {
    row,
    tools,
    actor,
    approvalId: approval.id,
    isSelfApproved: change.decision?.isByRequester === true,
  });
}

/**
 * Approves a server on registration: its tools' definitions are pinned, it becomes `approved` and
 * `mcp-gateway.server.approved` says whether its requester approved it.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The inserted row, its tools, the registrant, the request's ID and whether the requester approved it.
 * @returns The approved row, or the write error.
 */
async function approveRegistered(
  transaction: ITenantTransaction,
  input: {
    readonly row: IServerRow;
    readonly tools: readonly INewTool[];
    readonly actor: ICallerPrincipal;
    readonly approvalId: string;
    readonly isSelfApproved: boolean;
  },
): Promise<IResult<IServerRow, IRequestError>> {
  const { row, tools, actor } = input;
  const toolIds = tools.map((tool) => tool.id);
  await pinTools(transaction, toolIds);
  const approvedRow = await updateServerRow(transaction, {
    serverId: row.id,
    changes: { status: "approved" },
  });
  if (!approvedRow.isOk) return approvedRow;
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.server.approved",
    actor,
    data: { serverId: row.id, approvalId: input.approvalId, isSelfApproved: input.isSelfApproved },
  });
  return emitted.isOk ? ok(approvedRow.value) : emitted;
}
