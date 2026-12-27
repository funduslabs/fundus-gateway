import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOperationResult } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantSnapshot } from "../../../repositories/withTenantSnapshot.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IPendingApprovalCount } from "../../../interfaces/IPendingApprovalCount.ts";
import type { IPendingApprovalCounts } from "../../../interfaces/IPendingApprovalCounts.ts";
import type { pendingOverviewsDocumentSchema } from "../schemas/pendingOverviewsDocumentSchema.ts";

/** A count of open requests as the API shows it. */
function pendingOf(count: IPendingApprovalCount) {
  return { count: count.count, oldestCreatedAt: count.oldestCreatedAt?.toISOString() ?? null };
}

/**
 * The attributes of the `pending-overviews` document; a part the caller may not decide is `null`.
 *
 * @param approvals - The open approval requests of servers and tools, or `null`.
 * @param reidentifications - The re-identifications the caller may decide, or `null`.
 * @returns The document's attributes.
 */
function attributesOf(
  approvals: IPendingApprovalCounts | null,
  reidentifications: IPendingApprovalCount | null,
): z.input<typeof pendingOverviewsDocumentSchema>["data"]["attributes"] {
  return {
    approvals:
      approvals === null
        ? null
        : { servers: pendingOf(approvals.servers), tools: pendingOf(approvals.tools) },
    reidentifications: reidentifications === null ? null : pendingOf(reidentifications),
  };
}

/**
 * `getPendingOverview`: "What is waiting for me?". The open
 * approval requests of servers and tools but the caller's own that need a
 * second person, for a caller who may decide them
 * (`mcp-gateway.approve_servers`, which `server#approve` requires), and
 * the re-identifications another person requested, for a person who may
 * decide them (`reidentify_audit` and `read_audit`). It needs
 * `mcp-gateway.use`, the operation's permission (`403`); then a
 * part the caller may not decide is `null`; a caller who may decide
 * neither is refused with `403`. Who requested is never shown.
 *
 * @param context - The request, with the caller whose permissions are checked and the overview's dependencies.
 * @returns The `200` result with the tenant's `pending-overviews` document, or the `403` or read error.
 */
export async function getPendingOverview(
  context: IRequestContext,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const [approving, reidentifying] = await Promise.all([
    holdsAnyTenantPermission(context, [PERMISSIONS.approveServers]),
    context.overview.canReidentify(context),
  ]);
  if (!approving.isOk) return approving;
  if (!reidentifying.isOk) return reidentifying;
  const approves = approving.value;
  const reidentifies = reidentifying.value;
  if (!approves && !reidentifies) {
    return err(permissionMissingError([PERMISSIONS.approveServers, PERMISSIONS.reidentifyAudit]));
  }
  const read = await withTenantSnapshot(context, async (transaction) =>
    ok({
      approvals: approves
        ? await context.overview.countPendingApprovals(transaction, { principal: context.caller.principal })
        : null,
      reidentifications: reidentifies
        ? await context.overview.countDecidableReidentifications(transaction, {
            userId: context.caller.principal.id,
          })
        : null,
    }),
  );
  if (!read.isOk) return read;
  const { approvals, reidentifications } = read.value;
  const document: z.input<typeof pendingOverviewsDocumentSchema> = {
    data: {
      type: "pending-overviews",
      id: context.caller.tenantId,
      attributes: attributesOf(approvals, reidentifications),
    },
  };
  return ok({ status: 200, document });
}
