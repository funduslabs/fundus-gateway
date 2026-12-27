import { err } from "@fundusstack/platform-sdk/core";
import { rejectedValueOf } from "../../../services/rejectedValueOf.ts";
import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createCollectionDocument,
  type IOperationResult,
  parseFilters,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { reidentificationSortValueOf } from "./reidentificationSortValueOf.ts";
import { REIDENTIFICATION_STATUSES } from "../constants/REIDENTIFICATION_STATUSES.ts";
import { findApprovals } from "../../../repositories/findApprovals.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import type { IReidentificationListFilters } from "../interfaces/IReidentificationListFilters.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { listReidentificationRecords } from "../repositories/listReidentificationRecords.ts";
import type { listReidentificationsQuerySchema } from "../schemas/listReidentificationsQuerySchema.ts";
import { requireReidentificationAccess } from "./requireReidentificationAccess.ts";
import { rejectUndeclared } from "../../../services/rejectUndeclared.ts";

/**
 * Reads a page of re-identifications with their approval requests.
 * `readRows` of `readListPage` rejects on a failure, so a missing approval
 * request rejects with a `500`.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The page request with the status filter.
 * @returns The views of the page, in its order.
 */
async function readViews(
  transaction: ITenantTransaction,
  input: IReidentificationListFilters,
): Promise<IReidentificationView[]> {
  const records = await listReidentificationRecords(transaction, input);
  const approvals = await findApprovals(
    transaction,
    records.map((record) => record.reidentification.approvalId),
  );
  return records.map((record) => {
    const approval = approvals.find((row) => row.id === record.reidentification.approvalId);
    if (approval === undefined) {
      return rejectedValueOf(
        err({
          code: "internal",
          detail: "The request could not be completed.",
          cause: new Error(`The approval of ${record.reidentification.id} is missing.`),
        }),
      );
    }
    return { ...record, approval };
  });
}

/**
 * `listReidentifications`: a page of the tenant's re-identifications,
 * filtered by status; by default newest first. Anyone without both
 * permissions of a re-identification (only people hold `reidentify_audit`)
 * is refused with `403` `permission_missing`.
 *
 * @param context - The request's context.
 * @param query - The validated list query: status filter, sort, cursor and page size.
 * @returns The `200` answer with the page and its cursors, or the `400`, `403` or other request error.
 */
export async function listReidentifications(
  context: IRequestContext,
  query: z.output<typeof listReidentificationsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declared = rejectUndeclared("filter[status]", statuses, REIDENTIFICATION_STATUSES);
  if (!declared.isOk) return declared;
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "descending" }],
      timestampFields: ["createdAt"],
      readRows: (request) => readViews(transaction, { ...request, statuses }),
      valueOf: reidentificationSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(reidentificationResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
