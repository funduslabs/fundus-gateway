import { err } from "@fundusstack/core";
import { rejectedValueOf } from "../../../shared/results/rejectedValueOf.ts";
import { type IResult, ok } from "@fundusstack/core";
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
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { reidentificationSortValueOf } from "../mappers/reidentificationSortValueOf.ts";
import { reidentificationStatuses } from "../reidentificationConstants.ts";
import { findApprovals } from "../../approvals/index.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { listReidentificationRecords } from "../repositories/listReidentificationRecords.ts";
import type { listReidentificationsQuerySchema } from "../schemas/listReidentificationsQuerySchema.ts";
import { requireReidentificationAccess } from "./canReidentify.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * `listReidentifications`: a page of the tenant's re-identifications,
 * filtered by status; by default newest first. Anyone but a person with
 * both permissions of a re-identification is refused with `403`: a
 * service account with `person_required`, anyone else with
 * `permission_missing`.
 */
export async function listReidentifications(
  context: RequestContext,
  query: z.output<typeof listReidentificationsQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  const declared = rejectUndeclared("filter[status]", statuses, reidentificationStatuses);
  if (!declared.isOk) return declared;
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "descending" }],
      timestampFields: ["createdAt"],
      readRows: async (request): Promise<ReidentificationView[]> => {
        const records = await listReidentificationRecords(transaction, { ...request, statuses });
        const approvals = await findApprovals(
          transaction,
          records.map((record) => record.reidentification.approvalId),
        );
        return records.map((record) => {
          const approval = approvals.find((row) => row.id === record.reidentification.approvalId);
          // `readRows` of `readListPage` rejects on a failure.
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
      },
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
