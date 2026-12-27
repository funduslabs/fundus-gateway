import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { auditRecordResourceOf } from "./auditRecordResourceOf.ts";
import { auditRecordSortValueOf } from "./auditRecordSortValueOf.ts";
import { listAuditRecordRows } from "../repositories/listAuditRecordRows.ts";
import type { listAuditRecordsQuerySchema } from "../schemas/listAuditRecordsQuerySchema.ts";
import { auditRecordFiltersOf } from "./auditRecordFiltersOf.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `listAuditRecords`: a page of the tenant's audit records, each with the
 * explanation of its decision, filtered by time range, decision, reason,
 * outcome, virtual server, server, tool and principal; newest first by
 * default. Pseudonyms stay pseudonyms. Without `mcp-gateway.read_audit`
 * it is `403` (.docs/api.md rule 4). A read is not an event.
 *
 * @param context - The request's context.
 * @param query - The validated list query: filters, sort, cursor and page size.
 * @returns The `200` answer with the page and its cursors, or the `400`, `403` or other request error.
 */
export async function listAuditRecords(
  context: IRequestContext,
  query: z.output<typeof listAuditRecordsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const filters = auditRecordFiltersOf(query);
  if (!filters.isOk) return filters;
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.readAudit]));
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["startedAt"],
      defaultSort: [{ field: "startedAt", direction: "descending" }],
      timestampFields: ["startedAt"],
      readRows: async (request) => listAuditRecordRows(transaction, { ...request, ...filters.value }),
      valueOf: auditRecordSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(auditRecordResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
