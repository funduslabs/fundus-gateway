import { createCollectionDocument, type OperationResult, readListPage } from "@funduslabs/server";
import type { z } from "zod";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { auditRecordResourceOf } from "../mappers/auditRecordResourceOf.ts";
import { auditRecordSortValueOf } from "../mappers/auditRecordSortValueOf.ts";
import { listAuditRecordRows } from "../repositories/listAuditRecordRows.ts";
import type { listAuditRecordsQuerySchema } from "../schemas/listAuditRecordsQuerySchema.ts";
import { auditRecordFiltersOf } from "./auditRecordFiltersOf.ts";
import { canReadAudit } from "./canReadAudit.ts";

/**
 * `listAuditRecords`: a page of the tenant's audit records, each with the
 * explanation of its decision, filtered by time range, decision, reason,
 * outcome, virtual server, server, tool and principal; newest first by
 * default. Pseudonyms stay pseudonyms. Without `mcp_gateway.read_audit`
 * the list is empty (docs/api.md rule 4). A read is not an event
 * (ADR 0003 §7).
 */
export async function listAuditRecords(
  context: RequestContext,
  query: z.output<typeof listAuditRecordsQuerySchema>,
): Promise<OperationResult> {
  const filters = auditRecordFiltersOf(query);
  const permitted = await canReadAudit(context);
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["startedAt"],
      defaultSort: [{ field: "startedAt", direction: "descending" }],
      timestampFields: ["startedAt"],
      readRows: async (request) =>
        permitted ? listAuditRecordRows(transaction, { ...request, ...filters }) : [],
      valueOf: auditRecordSortValueOf,
    }),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(auditRecordResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
