import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult, readListPage } from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { auditRecordResourceOf } from "../mappers/auditRecordResourceOf.ts";
import { auditRecordSortValueOf } from "../mappers/auditRecordSortValueOf.ts";
import { listAuditRecordRows } from "../repositories/listAuditRecordRows.ts";
import type { listAuditRecordsQuerySchema } from "../schemas/listAuditRecordsQuerySchema.ts";
import { auditRecordFiltersOf } from "./auditRecordFiltersOf.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `listAuditRecords`: a page of the tenant's audit records, each with the
 * explanation of its decision, filtered by time range, decision, reason,
 * outcome, virtual server, server, tool and principal; newest first by
 * default. Pseudonyms stay pseudonyms. Without `mcp-gateway.read_audit`
 * it is `403` (.docs/api.md rule 4). A read is not an event.
 */
export async function listAuditRecords(
  context: RequestContext,
  query: z.output<typeof listAuditRecordsQuerySchema>,
): Promise<OperationResult> {
  const filters = auditRecordFiltersOf(query);
  if (!(await canReadAudit(context))) throw fundusErrorOf(permissionMissingError([permissions.readAudit]));
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
        query,
        sortable: ["startedAt"],
        defaultSort: [{ field: "startedAt", direction: "descending" }],
        timestampFields: ["startedAt"],
        readRows: async (request) => listAuditRecordRows(transaction, { ...request, ...filters }),
        valueOf: auditRecordSortValueOf,
      }),
    ),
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
