import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
} from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalStatuses, approvalSubjectTypes } from "../approvalConstants.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { approvalSortValueOf } from "../mappers/approvalSortValueOf.ts";
import { listApprovalRows } from "../repositories/listApprovalRows.ts";
import type { listApprovalsQuerySchema } from "../schemas/listApprovalsQuerySchema.ts";
import { canReadApprovals } from "./canReadApprovals.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * Fails with `400` `invalid_request` for the first value of a filter that the
 * operation does not declare.
 */

/**
 * `listApprovals`: a page of the tenant's approval requests, filtered by
 * status, subject type and subject; by default newest first. Without
 * `manage_servers` or `approve_servers` it is `403` (.docs/api.md rule 4).
 */
export async function listApprovals(
  context: RequestContext,
  query: z.output<typeof listApprovalsQuerySchema>,
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  orHttpError(rejectUndeclared("filter[status]", statuses, approvalStatuses));
  const subjectTypes = filters["subjectType"] ?? [];
  orHttpError(rejectUndeclared("filter[subjectType]", subjectTypes, approvalSubjectTypes));
  if (!(await canReadApprovals(context))) {
    throw fundusErrorOf(permissionMissingError([permissions.manageServers, permissions.approveServers]));
  }
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
        query,
        sortable: ["createdAt"],
        defaultSort: [{ field: "createdAt", direction: "descending" }],
        timestampFields: ["createdAt"],
        readRows: async (request) =>
          listApprovalRows(transaction, {
            ...request,
            statuses,
            // Requests of re-identifications are never listed here.
            subjectTypes: subjectTypes.length > 0 ? subjectTypes : approvalSubjectTypes,
            subjectIds: filters["subject"] ?? [],
          }),
        valueOf: approvalSortValueOf,
      }),
    ),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(approvalResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
