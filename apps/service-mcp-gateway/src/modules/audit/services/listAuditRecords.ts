import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  readListPage,
  type RequestError,
} from "@fundusstack/server";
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
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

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
): Promise<IResult<OperationResult, RequestError>> {
  const filters = auditRecordFiltersOf(query);
  if (!filters.isOk) return filters;
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.readAudit]));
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
