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
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { reidentificationSortValueOf } from "../mappers/reidentificationSortValueOf.ts";
import { reidentificationStatuses } from "../reidentificationConstants.ts";
import { findApprovals } from "../../approvals/index.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { listReidentificationRecords } from "../repositories/listReidentificationRecords.ts";
import type { listReidentificationsQuerySchema } from "../schemas/listReidentificationsQuerySchema.ts";
import { canReidentify } from "./canReidentify.ts";

/**
 * `listReidentifications`: a page of the tenant's re-identifications,
 * filtered by status; by default newest first. For anyone but a person
 * with both permissions of ADR 0003 §3.2 the list is empty (§3.7).
 */
export async function listReidentifications(
  context: RequestContext,
  query: z.output<typeof listReidentificationsQuerySchema>,
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  rejectUndeclared("filter[status]", statuses, reidentificationStatuses);
  const permitted = await canReidentify(context);
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["createdAt"],
      defaultSort: [{ field: "createdAt", direction: "descending" }],
      timestampFields: ["createdAt"],
      readRows: async (request): Promise<ReidentificationView[]> => {
        if (!permitted) return [];
        const records = await listReidentificationRecords(transaction, { ...request, statuses });
        const approvals = await findApprovals(
          transaction,
          records.map((record) => record.reidentification.approvalId),
        );
        return records.map((record) => {
          const approval = approvals.find((row) => row.id === record.reidentification.approvalId);
          if (approval === undefined)
            throw new Error(`The approval of ${record.reidentification.id} is missing.`);
          return { ...record, approval };
        });
      },
      valueOf: reidentificationSortValueOf,
    }),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(reidentificationResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
