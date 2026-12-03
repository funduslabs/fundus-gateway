import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { countPendingApprovals, type PendingApprovalCount } from "../../approvals/index.ts";
import { canReidentify, countDecidableReidentifications } from "../../reidentifications/index.ts";
import type { pendingOverviewsDocumentSchema } from "../schemas/pendingOverviewsDocumentSchema.ts";

/** A count of open requests as the API shows it. */
function pendingOf(count: PendingApprovalCount) {
  return { count: count.count, oldestCreatedAt: count.oldestCreatedAt?.toISOString() ?? null };
}

/**
 * `getPendingOverview`: "What is waiting for me?" (ADR 0031 §4). The open
 * approval requests of servers and tools, for a caller who may decide them
 * (`mcp_gateway.approve_servers`, which `server#approve` requires), and
 * the re-identifications another person requested, for a person who may
 * decide them (`reidentify_audit` and `read_audit`, ADR 0003 §3.2). A
 * part the caller may not decide is `null`; who requested is never shown.
 */
export async function getPendingOverview(context: RequestContext): Promise<OperationResult> {
  const [approves, reidentifies] = await Promise.all([
    holdsAnyTenantPermission(context, [permissions.approveServers]),
    canReidentify(context),
  ]);
  const { approvals, reidentifications } = await withTenantTransaction(context, async (transaction) => ({
    approvals: approves ? await countPendingApprovals(transaction) : null,
    reidentifications: reidentifies
      ? await countDecidableReidentifications(transaction, { userId: context.caller.principal.id })
      : null,
  }));
  const document: z.input<typeof pendingOverviewsDocumentSchema> = {
    data: {
      type: "pending-overviews",
      id: context.caller.tenantId,
      attributes: {
        approvals:
          approvals === null
            ? null
            : { servers: pendingOf(approvals.servers), tools: pendingOf(approvals.tools) },
        reidentifications: reidentifications === null ? null : pendingOf(reidentifications),
      },
    },
  };
  return { status: 200, document };
}
