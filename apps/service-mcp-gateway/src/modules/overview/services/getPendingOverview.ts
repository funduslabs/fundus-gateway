import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantSnapshot } from "../../../shared/database/withTenantSnapshot.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { countPendingApprovals, type PendingApprovalCount } from "../../approvals/index.ts";
import { canReidentify, countDecidableReidentifications } from "../../reidentifications/index.ts";
import type { pendingOverviewsDocumentSchema } from "../schemas/pendingOverviewsDocumentSchema.ts";

/** A count of open requests as the API shows it. */
function pendingOf(count: PendingApprovalCount) {
  return { count: count.count, oldestCreatedAt: count.oldestCreatedAt?.toISOString() ?? null };
}

/**
 * `getPendingOverview`: "What is waiting for me?". The open
 * approval requests of servers and tools, for a caller who may decide them
 * (`mcp-gateway.approve_servers`, which `server#approve` requires), and
 * the re-identifications another person requested, for a person who may
 * decide them (`reidentify_audit` and `read_audit`). It needs
 * `mcp-gateway.use`, the operation's permission (`403`); then a
 * part the caller may not decide is `null`; a caller who may decide
 * neither is refused with `403`. Who requested is never shown.
 */
export async function getPendingOverview(context: RequestContext): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.use);
  const [approves, reidentifies] = await Promise.all([
    holdsAnyTenantPermission(context, [permissions.approveServers]),
    canReidentify(context),
  ]);
  if (!approves && !reidentifies) {
    throw permissionMissingError([permissions.approveServers, permissions.reidentifyAudit]);
  }
  const { approvals, reidentifications } = await withTenantSnapshot(context, async (transaction) => ({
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
