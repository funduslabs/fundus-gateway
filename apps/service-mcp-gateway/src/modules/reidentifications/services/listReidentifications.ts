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
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { reidentificationSortValueOf } from "../mappers/reidentificationSortValueOf.ts";
import { reidentificationStatuses } from "../reidentificationConstants.ts";
import { findApprovals } from "../../approvals/index.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { listReidentificationRecords } from "../repositories/listReidentificationRecords.ts";
import type { listReidentificationsQuerySchema } from "../schemas/listReidentificationsQuerySchema.ts";
import { requireReidentificationAccess } from "./canReidentify.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { rejectUndeclared } from "../../../shared/http/rejectUndeclared.ts";

/**
 * Fails with `400` `invalid_request` for the first value of a filter that the
 * operation does not declare.
 */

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
): Promise<OperationResult> {
  const filters = parseFilters(query);
  const statuses = filters["status"] ?? [];
  orHttpError(rejectUndeclared("filter[status]", statuses, reidentificationStatuses));
  await requireReidentificationAccess(context);
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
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
            if (approval === undefined)
              throw new Error(`The approval of ${record.reidentification.id} is missing.`);
            return { ...record, approval };
          });
        },
        valueOf: reidentificationSortValueOf,
      }),
    ),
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
