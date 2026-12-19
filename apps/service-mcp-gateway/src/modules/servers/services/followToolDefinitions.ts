import { type IResult, ok } from "@fundusstack/core";
import type { OutboxTransaction } from "@fundusstack/events-server";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { RelationshipUpdate } from "@fundusstack/platform-sdk";
import type { RequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { openApproval } from "../../../services/openApproval.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import { GATEWAY_APPROVAL_ACTOR } from "../../../constants/GATEWAY_APPROVAL_ACTOR.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { deleteTools } from "../repositories/deleteTools.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { updateToolDefinition } from "../repositories/updateToolDefinition.ts";
import { serverApprovalPolicy } from "../../../constants/serverApprovalPolicy.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { toolApprovalSnapshotOf } from "./toolApprovalSnapshotOf.ts";
import { toolSnapshotChangesOf } from "./toolSnapshotChangesOf.ts";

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
    readonly outbox: OutboxTransaction;
    readonly server: IServerRow;
    readonly tools: readonly IUpstreamTool[];
  },
): Promise<
  IResult<{ readonly writes: RelationshipUpdate[]; readonly removedToolIds: string[] }, RequestError>
> {
  const { outbox, server } = input;
  const serverId = server.id;
  const stored = await findServerTools(transaction, serverId);
  const byId = new Map(stored.map((tool) => [tool.id, tool]));
  const changes = toolSnapshotChangesOf(server, stored, input.tools);
  const emitChange = (
    toolId: string,
    change: "added" | "changed" | "removed",
    definitionHash?: string,
  ): Promise<unknown> =>
    gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.tool.definition_changed",
      actor: GATEWAY_ACTOR,
      data: { serverId, toolId, change, ...(definitionHash === undefined ? {} : { definitionHash }) },
    });
  for (const tool of changes.removed) {
    const withdrawn = await withdrawOpenApproval(transaction, {
      subjectType: "tools",
      subjectId: tool.id,
      actor: GATEWAY_APPROVAL_ACTOR,
      reason: "The server no longer lists the tool.",
    });
    if (!withdrawn.isOk) return withdrawn;
    await emitChange(tool.id, "removed");
  }
  await deleteTools(
    transaction,
    changes.removed.map((tool) => tool.id),
  );
  await insertTools(transaction, changes.added);
  for (const tool of changes.added) {
    const opened = await openApproval(transaction, {
      subjectType: "tools",
      subjectId: tool.id,
      requester: GATEWAY_APPROVAL_ACTOR,
      reason: "The server lists a new tool.",
      policy: serverApprovalPolicy,
      snapshot: toolApprovalSnapshotOf(tool, null),
      warnings: [],
    });
    if (!opened.isOk) return opened;
    await emitChange(tool.id, "added", tool.definitionHash);
  }
  const withdrawn: string[] = [];
  for (const kept of changes.kept) {
    const row = byId.get(kept.id);
    if (row === undefined || row.definitionHash === kept.definitionHash) continue;
    const pinned =
      row.approvedDefinition === null || row.approvedDefinitionHash === null
        ? null
        : { definition: row.approvedDefinition, definitionHash: row.approvedDefinitionHash };
    await updateToolDefinition(transaction, {
      ...kept,
      status: pinned === null ? "pending_approval" : "changed",
    });
    const closed = await withdrawOpenApproval(transaction, {
      subjectType: "tools",
      subjectId: kept.id,
      actor: GATEWAY_APPROVAL_ACTOR,
      reason: "The tool's definition changed again.",
    });
    if (!closed.isOk) return closed;
    const opened = await openApproval(transaction, {
      subjectType: "tools",
      subjectId: kept.id,
      requester: GATEWAY_APPROVAL_ACTOR,
      reason: "The tool's definition changed.",
      policy: serverApprovalPolicy,
      snapshot: toolApprovalSnapshotOf({ ...row, ...kept }, pinned),
      warnings: [],
    });
    if (!opened.isOk) return opened;
    await emitChange(kept.id, "changed", kept.definitionHash);
    // Also for a tool not approved in PostgreSQL: deleting a missing relationship changes nothing.
    withdrawn.push(kept.id);
  }
  return ok({
    writes: [
      ...creationUpdatesOf({
        tenantId: transaction.tenantId,
        serverId,
        shouldCreateServer: false,
        toolIds: changes.added.map((tool) => tool.id),
      }),
      ...approvalUpdatesOf({ tenantId: transaction.tenantId, toolIds: withdrawn, shouldWithdraw: true }),
    ],
    removedToolIds: changes.removed.map((tool) => tool.id),
  });
}
