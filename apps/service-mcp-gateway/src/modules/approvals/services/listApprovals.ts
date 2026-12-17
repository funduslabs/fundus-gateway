import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
  type RequestError,
} from "@fundusstack/server";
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
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * `listApprovals`: a page of the tenant's approval requests, filtered by
 * status, subject type and subject; by default newest first. Without
 * `manage_servers` or `approve_servers` it is `403` (.docs/api.md rule 4).
 */
export async function listApprovals(
  context: RequestContext,
  query: z.output<typeof listApprovalsQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declaredStatuses = rejectUndeclared("filter[status]", statuses, approvalStatuses);
  if (!declaredStatuses.isOk) return declaredStatuses;
  const subjectTypes = filters["subjectType"] ?? [];
  const declaredSubjectTypes = rejectUndeclared("filter[subjectType]", subjectTypes, approvalSubjectTypes);
  if (!declaredSubjectTypes.isOk) return declaredSubjectTypes;
  const readable = await canReadApprovals(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(permissionMissingError([permissions.manageServers, permissions.approveServers]));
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
          // Requests of re-identifications are never listed here.
          subjectTypes: subjectTypes.length > 0 ? subjectTypes : approvalSubjectTypes,
          subjectIds: filters["subject"] ?? [],
        }),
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
