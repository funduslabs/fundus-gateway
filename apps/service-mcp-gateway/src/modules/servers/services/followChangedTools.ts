import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOutboxTransaction } from "@fundusstack/server-sdk/events";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { APPROVAL_REASONS } from "../../../constants/APPROVAL_REASONS.ts";
import { GATEWAY_APPROVAL_ACTOR } from "../../../constants/GATEWAY_APPROVAL_ACTOR.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import { openServerApproval } from "../../../services/openServerApproval.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import type { IToolSnapshotChanges } from "../interfaces/IToolSnapshotChanges.ts";
import { updateToolDefinition } from "../repositories/updateToolDefinition.ts";
import { emitDefinitionChange } from "./emitDefinitionChange.ts";
import { toolApprovalSnapshotOf } from "./toolApprovalSnapshotOf.ts";

/**
 * Follows the tools a server lists again with another hash than before
 * (`followToolDefinitions`): each gets the new definition and waits for
 * re-approval (`changed`, or `pending_approval` when none was ever
 * approved); its open request is withdrawn and a new one opened with the
 * pinned and the new definition, and `mcp-gateway.tool.definition_changed`
 * is emitted. A tool listed with its stored hash changes nothing.
 *
 * @param transaction - The tenant transaction that holds the server's lock.
 * @param input - The transaction's outbox, the locked server's row, its stored tools and the tools it lists again.
 * @returns The IDs of the changed tools, whose approval SpiceDB withdraws, or the error of an approval request.
 */
export async function followChangedTools(
  transaction: ITenantTransaction,
  input: {
    readonly outbox: IOutboxTransaction;
    readonly server: IServerRow;
    readonly stored: readonly IToolRow[];
    readonly kept: IToolSnapshotChanges["kept"];
  },
): Promise<IResult<string[], IRequestError>> {
  const byId = new Map(input.stored.map((tool) => [tool.id, tool]));
  const withdrawn: string[] = [];
  for (const kept of input.kept) {
    const row = byId.get(kept.id);
    if (row === undefined || row.definitionHash === kept.definitionHash) continue;
    const followed = await followChangedTool(transaction, { ...input, row, kept });
    if (!followed.isOk) return followed;
    // Also for a tool not approved in PostgreSQL: deleting a missing relationship changes nothing.
    withdrawn.push(kept.id);
  }
  return ok(withdrawn);
}

/**
 * Follows one tool listed with a new definition.
 *
 * @param transaction - The tenant transaction that holds the server's lock.
 * @param input - The transaction's outbox, the locked server's row, the stored tool and its new definition.
 * @returns Nothing, or the error of an approval request.
 */
async function followChangedTool(
  transaction: ITenantTransaction,
  input: {
    readonly outbox: IOutboxTransaction;
    readonly server: IServerRow;
    readonly row: IToolRow;
    readonly kept: IToolSnapshotChanges["kept"][number];
  },
): Promise<IResult<void, IRequestError>> {
  const { row, kept } = input;
  const pinned = pinnedOf(row);
  await updateToolDefinition(transaction, {
    ...kept,
    status: pinned === null ? "pending_approval" : "changed",
  });
  const closed = await withdrawOpenApproval(transaction, {
    subjectType: "tools",
    subjectId: kept.id,
    actor: GATEWAY_APPROVAL_ACTOR,
    reason: APPROVAL_REASONS.definitionChangedAgain,
  });
  if (!closed.isOk) return closed;
  const opened = await openServerApproval(transaction, {
    server: input.server,
    subjectType: "tools",
    subjectId: kept.id,
    requester: GATEWAY_APPROVAL_ACTOR,
    reason: APPROVAL_REASONS.definitionChanged,
    snapshot: toolApprovalSnapshotOf({ ...row, ...kept }, pinned),
    warnings: [],
  });
  if (!opened.isOk) return opened;
  await emitDefinitionChange(input.outbox, {
    serverId: input.server.id,
    toolId: kept.id,
    change: "changed",
    definitionHash: kept.definitionHash,
  });
  return ok(undefined);
}

/**
 * The definition a tool was last approved with.
 *
 * @param row - The stored tool.
 * @returns The pinned definition and its hash, or `null` when none was ever approved.
 */
function pinnedOf(row: IToolRow): {
  readonly definition: NonNullable<IToolRow["approvedDefinition"]>;
  readonly definitionHash: string;
} | null {
  return row.approvedDefinition === null || row.approvedDefinitionHash === null
    ? null
    : { definition: row.approvedDefinition, definitionHash: row.approvedDefinitionHash };
}
