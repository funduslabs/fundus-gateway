import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { openApproval } from "../../approvals/index.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import { insertTools } from "../repositories/insertTools.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import { serverApprovalPolicy } from "../serverApprovalPolicy.ts";
import { approvalSnapshotOf } from "./approvalSnapshotOf.ts";
import { newToolsOf } from "./newToolsOf.ts";

/**
 * Stores what the discovery of a server that waited for its credential or
 * connection found (ADR 0019 §5, ADR 0025 §8), in the transaction that
 * holds the server locked: its tools, the time of the listing and the next
 * check, the status `pending_approval` and an approval request with the
 * reason given. The requester's approval is not recorded automatically;
 * deciding the request follows the approval policy. Returns the changed
 * row and the ids of the new tools, whose relationships the caller queues.
 */
export async function storeDiscoveredTools(
  transaction: TenantTransaction,
  input: {
    readonly row: ServerRow;
    readonly tools: readonly UpstreamTool[];
    readonly requester: { readonly type: "user" | "service_account"; readonly id: string };
    readonly reason: string;
    readonly intervalMs: number;
  },
): Promise<{ readonly row: ServerRow; readonly toolIds: string[] }> {
  const serverId = input.row.id;
  const stored = await findServerTools(transaction, serverId);
  const tools = newToolsOf(input.row, input.tools, new Set(stored.map((tool) => tool.exposedName)));
  await insertTools(transaction, tools);
  await scheduleDefinitionCheck(transaction, { serverId, intervalMs: input.intervalMs, checked: true });
  const row = await updateServerRow(transaction, {
    serverId,
    changes: { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() },
  });
  await openApproval(transaction, {
    subjectType: "servers",
    subjectId: serverId,
    requester: input.requester,
    reason: input.reason,
    policy: serverApprovalPolicy,
    ...approvalSnapshotOf(row, tools),
  });
  return { row, toolIds: tools.map((tool) => tool.id) };
}
