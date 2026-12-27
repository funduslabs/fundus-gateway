import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { IRelationshipUpdate } from "@fundusstack/platform-sdk";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { APPROVAL_REASONS } from "../../../constants/APPROVAL_REASONS.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { openServerApproval } from "../../../services/openServerApproval.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import { GATEWAY_APPROVAL_ACTOR } from "../../../constants/GATEWAY_APPROVAL_ACTOR.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { deleteTools } from "../repositories/deleteTools.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { toolApprovalSnapshotOf } from "./toolApprovalSnapshotOf.ts";
import { toolSnapshotChangesOf } from "./toolSnapshotChangesOf.ts";
import { followChangedTools } from "./followChangedTools.ts";
import { emitDefinitionChange } from "./emitDefinitionChange.ts";
import type { INewTool } from "../../../interfaces/INewTool.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";

/**
 * Follows a fresh list of a checked server's tools in the caller's tenant
 * transaction, which holds the server's lock. Pinning is per
 * tool; the server stays as it is:
 *
 * - a tool listed with another hash than before gets the new definition and
 *   waits for re-approval (`changed`, or `pending_approval` when none was
 *   ever approved); its open request is withdrawn and a new one opened with
 *   the pinned and the new definition, and the tool loses `approved` in
 *   SpiceDB, so it is withheld until the change is approved;
 * - a new tool is stored `pending_approval` with its SpiceDB object and
 *   gets its own request;
 * - a tool no longer listed is removed with its open request and, after
 *   the commit, every relationship of it, grants included.
 *
 * Each emits `mcp-gateway.tool.definition_changed` with the gateway as its
 * actor. A tool listed with its stored hash changes nothing, also when it
 * is `rejected`. Returns the relationship changes to queue.
 *
 * @param transaction - The tenant transaction that holds the server's lock.
 * @param input - The transaction's outbox, the locked server's row and the tools it lists now.
 * @returns The relationship writes and the IDs of the removed tools, or the error of an approval request.
 */
export async function followToolDefinitions(
  transaction: ITenantTransaction,
  input: {
    readonly outbox: IOutboxTransaction;
    readonly server: IServerRow;
    readonly tools: readonly IUpstreamTool[];
  },
): Promise<
  IResult<{ readonly writes: IRelationshipUpdate[]; readonly removedToolIds: string[] }, IRequestError>
> {
  const { outbox, server } = input;
  const serverId = server.id;
  const stored = await findServerTools(transaction, serverId);
  const changes = toolSnapshotChangesOf(server, stored, input.tools);
  const removed = await withdrawRemovedTools(transaction, { outbox, serverId, removed: changes.removed });
  if (!removed.isOk) return removed;
  const removedToolIds = changes.removed.map((tool) => tool.id);
  await deleteTools(transaction, removedToolIds);
  await insertTools(transaction, changes.added);
  const added = await openAddedTools(transaction, { outbox, server, added: changes.added });
  if (!added.isOk) return added;
  const withdrawn = await followChangedTools(transaction, { outbox, server, stored, kept: changes.kept });
  if (!withdrawn.isOk) return withdrawn;
  return ok({
    writes: [
      ...creationUpdatesOf({
        tenantId: transaction.tenantId,
        serverId,
        shouldCreateServer: false,
        toolIds: changes.added.map((tool) => tool.id),
      }),
      ...approvalUpdatesOf({
        tenantId: transaction.tenantId,
        toolIds: withdrawn.value,
        shouldWithdraw: true,
      }),
    ],
    removedToolIds,
  });
}

/**
 * Withdraws the open requests of the tools the server no longer lists and emits their removal.
 *
 * @param transaction - The tenant transaction that holds the server's lock.
 * @param input - The transaction's outbox, the server's ID and the removed tools.
 * @returns Nothing, or the error of withdrawing a request.
 */
async function withdrawRemovedTools(
  transaction: ITenantTransaction,
  input: {
    readonly outbox: IOutboxTransaction;
    readonly serverId: string;
    readonly removed: readonly IToolRow[];
  },
): Promise<IResult<void, IRequestError>> {
  for (const tool of input.removed) {
    const withdrawn = await withdrawOpenApproval(transaction, {
      subjectType: "tools",
      subjectId: tool.id,
      actor: GATEWAY_APPROVAL_ACTOR,
      reason: APPROVAL_REASONS.toolRemoved,
    });
    if (!withdrawn.isOk) return withdrawn;
    await emitDefinitionChange(input.outbox, {
      serverId: input.serverId,
      toolId: tool.id,
      change: "removed",
    });
  }
  return ok(undefined);
}

/**
 * Opens a request for each new tool and emits its addition.
 *
 * @param transaction - The tenant transaction that holds the server's lock.
 * @param input - The transaction's outbox, the locked server's row and the added tools.
 * @returns Nothing, or the error of opening a request.
 */
async function openAddedTools(
  transaction: ITenantTransaction,
  input: {
    readonly outbox: IOutboxTransaction;
    readonly server: IServerRow;
    readonly added: readonly INewTool[];
  },
): Promise<IResult<void, IRequestError>> {
  for (const tool of input.added) {
    const opened = await openServerApproval(transaction, {
      server: input.server,
      subjectType: "tools",
      subjectId: tool.id,
      requester: GATEWAY_APPROVAL_ACTOR,
      reason: APPROVAL_REASONS.toolAdded,
      snapshot: toolApprovalSnapshotOf(tool, null),
      warnings: [],
    });
    if (!opened.isOk) return opened;
    await emitDefinitionChange(input.outbox, {
      serverId: input.server.id,
      toolId: tool.id,
      change: "added",
      definitionHash: tool.definitionHash,
    });
  }
  return ok(undefined);
}
