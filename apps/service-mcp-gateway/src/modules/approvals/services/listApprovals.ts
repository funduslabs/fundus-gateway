import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IListRowsRequest,
  type IOperationResult,
  parseFilters,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { APPROVAL_STATUSES } from "../../../constants/APPROVAL_STATUSES.ts";
import { APPROVAL_SUBJECT_TYPES } from "../../../constants/APPROVAL_SUBJECT_TYPES.ts";
import { approvalResourceOf } from "../../../services/approvalResourceOf.ts";
import { approvalSortValueOf } from "./approvalSortValueOf.ts";
import { listApprovalRows } from "../repositories/listApprovalRows.ts";
import type { IApprovalListFilters } from "../interfaces/IApprovalListFilters.ts";
import type { listApprovalsQuerySchema } from "../schemas/listApprovalsQuerySchema.ts";
import { canReadApprovals } from "./canReadApprovals.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/**
 * The filters of the query: `invalid_request` for an undeclared status or
 * subject type. Requests of re-identifications are never listed here.
 *
 * @param query - The parsed query string.
 * @returns The filters, or the error of the first undeclared value.
 */
function listFiltersOf(
  query: z.output<typeof listApprovalsQuerySchema>,
): IResult<Omit<IApprovalListFilters, keyof IListRowsRequest>, IRequestError> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declaredStatuses = rejectUndeclared("filter[status]", statuses, APPROVAL_STATUSES);
  if (!declaredStatuses.isOk) return declaredStatuses;
  const subjectTypes = filters["subjectType"] ?? [];
  const declaredSubjectTypes = rejectUndeclared("filter[subjectType]", subjectTypes, APPROVAL_SUBJECT_TYPES);
  if (!declaredSubjectTypes.isOk) return declaredSubjectTypes;
  return ok({
    statuses,
    subjectTypes: subjectTypes.length > 0 ? subjectTypes : APPROVAL_SUBJECT_TYPES,
    subjectIds: filters["subject"] ?? [],
  });
}

/**
 * `listApprovals`: a page of the tenant's approval requests, filtered by
 * status, subject type and subject; by default newest first. Without
 * `manage_servers` or `approve_servers` it is `403` (.docs/api.md rule 4).
 *
 * @param context - The request's context with the caller, tenant and URL.
 * @param query - The parsed query string with filters, sort and page cursor.
 * @returns A `200` with the collection document, `invalid_request` for an undeclared status or subject type, or the
 *   `403`.
 */
export async function listApprovals(
  context: IRequestContext,
  query: z.output<typeof listApprovalsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const listFilters = listFiltersOf(query);
  if (!listFilters.isOk) return listFilters;
  const readable = await canReadApprovals(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(permissionMissingError([PERMISSIONS.manageServers, PERMISSIONS.approveServers]));
  }
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "descending" }],
      timestampFields: ["createdAt"],
      readRows: async (request) => listApprovalRows(transaction, { ...request, ...listFilters.value }),
      valueOf: approvalSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(approvalResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
