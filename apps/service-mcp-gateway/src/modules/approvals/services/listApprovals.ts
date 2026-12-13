import { permissions } from "@funduslabs/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
  rejectUndeclared,
} from "@funduslabs/server";
import type { z } from "zod";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { approvalStatuses, approvalSubjectTypes } from "../approvalConstants.ts";
import { approvalResourceOf } from "../mappers/approvalResourceOf.ts";
import { approvalSortValueOf } from "../mappers/approvalSortValueOf.ts";
import { listApprovalRows } from "../repositories/listApprovalRows.ts";
import type { listApprovalsQuerySchema } from "../schemas/listApprovalsQuerySchema.ts";
import { canReadApprovals } from "./canReadApprovals.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `listApprovals`: a page of the tenant's approval requests, filtered by
 * status, subject type and subject; by default newest first. Without
 * `manage_servers` or `approve_servers` it is `403` (docs/api.md rule 4).
 */
export async function listApprovals(
  context: RequestContext,
  query: z.output<typeof listApprovalsQuerySchema>,
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  rejectUndeclared("filter[status]", statuses, approvalStatuses);
  const subjectTypes = filters["subjectType"] ?? [];
  rejectUndeclared("filter[subjectType]", subjectTypes, approvalSubjectTypes);
  if (!(await canReadApprovals(context))) {
    throw permissionMissingError([permissions.manageServers, permissions.approveServers]);
  }
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "descending" }],
      timestampFields: ["createdAt"],
      readRows: async (request) =>
        listApprovalRows(transaction, {
          ...request,
          statuses,
          // Requests of re-identifications are never listed here (ADR 0003 §3.7).
          subjectTypes: subjectTypes.length > 0 ? subjectTypes : approvalSubjectTypes,
          subjectIds: filters["subject"] ?? [],
        }),
      valueOf: approvalSortValueOf,
    }),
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
