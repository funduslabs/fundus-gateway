import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantSnapshot } from "../../../shared/database/withTenantSnapshot.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { countPendingApprovals } from "../../approvals/repositories/countPendingApprovals.ts";
import type { PendingApprovalCount } from "../../approvals/interfaces/PendingApprovalCounts.ts";
import { canReidentify } from "../../reidentifications/services/canReidentify.ts";
import { countDecidableReidentifications } from "../../reidentifications/repositories/countDecidableReidentifications.ts";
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
export async function getPendingOverview(
  context: RequestContext,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  const [approving, reidentifying] = await Promise.all([
    holdsAnyTenantPermission(context, [permissions.approveServers]),
    canReidentify(context),
  ]);
  if (!approving.isOk) return approving;
  if (!reidentifying.isOk) return reidentifying;
  const approves = approving.value;
  const reidentifies = reidentifying.value;
  if (!approves && !reidentifies) {
    return err(permissionMissingError([permissions.approveServers, permissions.reidentifyAudit]));
  }
  const read = await withTenantSnapshot(context, async (transaction) =>
    ok({
      approvals: approves ? await countPendingApprovals(transaction) : null,
      reidentifications: reidentifies
        ? await countDecidableReidentifications(transaction, { userId: context.caller.principal.id })
        : null,
    }),
  );
  if (!read.isOk) return read;
  const { approvals, reidentifications } = read.value;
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
  return ok({ status: 200, document });
}
