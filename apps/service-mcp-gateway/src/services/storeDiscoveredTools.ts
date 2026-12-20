import { type IResult, ok } from "@fundusstack/core";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { IRequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { openApproval } from "./openApproval.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { insertTools } from "../repositories/insertTools.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { serverApprovalPolicy } from "../constants/serverApprovalPolicy.ts";
import { approvalSnapshotOf } from "./approvalSnapshotOf.ts";
import { newToolsOf } from "./newToolsOf.ts";

/**
 * Stores what the discovery of a server that waited for its credential or
 * connection found, in the transaction that
 * holds the server locked: its tools, the time of the listing and the next
 * check, the status `pending_approval` and an approval request with the
 * reason given. The requester's approval is not recorded automatically;
 * deciding the request follows the approval policy. Returns the changed
 * row and the ids of the new tools, whose relationships the caller queues.
 *
 * @param transaction - The tenant transaction that holds the server locked.
 * @param input - The locked row, the listed tools, the requester, the reason, and the check interval in ms.
 * @returns The changed row and the new tools' IDs, or the error of the server's update or the approval.
 */
export async function storeDiscoveredTools(
  transaction: ITenantTransaction,
  input: {
    readonly row: IServerRow;
    readonly tools: readonly IUpstreamTool[];
    readonly requester: { readonly type: "user" | "service_account"; readonly id: string };
    readonly reason: string;
    readonly intervalMs: number;
  },
): Promise<IResult<{ readonly row: IServerRow; readonly toolIds: string[] }, IRequestError>> {
  const serverId = input.row.id;
  const stored = await findServerTools(transaction, serverId);
  const tools = newToolsOf(input.row, input.tools, new Set(stored.map((tool) => tool.exposedName)));
  await insertTools(transaction, tools);
  await scheduleDefinitionCheck(transaction, { serverId, intervalMs: input.intervalMs, isChecked: true });
  const rowWritten = await updateServerRow(transaction, {
    serverId,
    changes: { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() },
  });
  if (!rowWritten.isOk) return rowWritten;
  const row = rowWritten.value;
  const opened = await openApproval(transaction, {
    subjectType: "servers",
    subjectId: serverId,
    requester: input.requester,
    reason: input.reason,
    policy: serverApprovalPolicy,
    ...approvalSnapshotOf(row, tools),
  });
  if (!opened.isOk) return opened;
  return ok({ row, toolIds: tools.map((tool) => tool.id) });
}
