import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOperationResult, IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantSnapshot } from "../../../interfaces/ITenantSnapshot.ts";
import { openTenantSnapshot } from "../../../repositories/openTenantSnapshot.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IAuditRecordFilters } from "../interfaces/IAuditRecordFilters.ts";
import { invalidQueryError } from "../errors/invalidQueryError.ts";
import { auditExportLineOf } from "./auditExportLineOf.ts";
import { ocsfApiActivityOf } from "./ocsfApiActivityOf.ts";
import { countAuditRecords } from "../repositories/countAuditRecords.ts";
import { streamAuditRecords } from "./streamAuditRecords.ts";
import type { IExportAuditRecordsQuery } from "../interfaces/IExportAuditRecordsQuery.ts";
import { auditRecordFiltersOf } from "./auditRecordFiltersOf.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * The end of the export's range: `filter[to]` or the time of the export,
 * whichever is earlier; `400` when it is not after `filter[from]`.
 *
 * @param from - The start of the range.
 * @param requestedTo - The end the query asked for, if any.
 * @returns The end of the range, or the `invalid_request` error at `filter[from]`.
 */
function rangeEndOf(from: Date, requestedTo: Date | undefined): IResult<Date, IRequestError> {
  const exportedAt = new Date();
  const to = requestedTo === undefined || requestedTo > exportedAt ? exportedAt : requestedTo;
  if (to <= from) {
    return err(
      invalidQueryError([
        { parameter: "filter[from]", detail: "Must be before the end of the range and not in the future." },
      ]),
    );
  }
  return ok(to);
}

/**
 * Counts the records of the export in the snapshot and commits
 * `mcp-gateway.audit_records.exported` with the real actor, the format, the
 * range and the count; closes the snapshot when either fails.
 *
 * @param context - The request's context.
 * @param snapshot - The open snapshot the records are read from.
 * @param input - The format and the filters, with the range.
 * @returns Nothing, or the request error of the count or the event.
 */
async function countAndRecordExport(
  context: IRequestContext,
  snapshot: ITenantSnapshot,
  input: {
    readonly format: IExportAuditRecordsQuery["format"];
    readonly filters: IAuditRecordFilters;
    readonly from: Date;
    readonly to: Date;
  },
): Promise<IResult<void, IRequestError>> {
  const { caller } = context;
  const recordCount = await snapshot.read((transaction) => countAuditRecords(transaction, input.filters));
  if (!recordCount.isOk) {
    snapshot.close();
    return recordCount;
  }
  const exported = await withTenantTransaction(context, async (transaction) => {
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.audit_records.exported",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: {
        format: input.format,
        from: input.from.toISOString(),
        to: input.to.toISOString(),
        recordCount: recordCount.value,
      },
    });
    if (!emitted.isOk) return emitted;
    return ok(undefined);
  });
  if (!exported.isOk) {
    snapshot.close();
    return exported;
  }
  return ok(undefined);
}

/**
 * `exportAuditRecords`: the tenant's final records in a time range,
 * filtered like the list, as JSON lines of the records (`json`) or of OCSF
 * API Activity events (`ocsf`), streamed oldest first. The range
 * ends at `filter[to]` or at the time of the export, whichever is earlier,
 * and holds the records that reached their final state by then. The count
 * and the records are read from one snapshot. Before the first record
 * leaves the gateway, `mcp-gateway.audit_records.exported` is committed with the real actor, the format, the range and the number of
 * records, without the other filters, which can name a pseudonym. Pseudonyms stay pseudonyms. Without
 * `mcp-gateway.read_audit` it is `403` and emits no event, like the list.
 *
 * @param context - The request's context.
 * @param query - The export query: the format, the time range and the filters of the list.
 * @returns The `200` answer with the streamed JSON lines as an attachment, or a `400`, `403` or other request error.
 */
export async function exportAuditRecords(
  context: IRequestContext,
  query: IExportAuditRecordsQuery,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.readAudit]));
  const requested = auditRecordFiltersOf(query);
  if (!requested.isOk) return requested;
  const from = new Date(query["filter[from]"]);
  const to = rangeEndOf(from, requested.value.to);
  if (!to.isOk) return to;
  const headers = {
    "content-disposition": `attachment; filename="audit-records.${query.format === "ocsf" ? "ocsf." : ""}jsonl"`,
  };
  // A record belongs to the export once it reached its final state by the end of the range.
  const filters: IAuditRecordFilters = { ...requested.value, from, to: to.value, finishedBy: to.value };
  const opened = await openTenantSnapshot(context);
  if (!opened.isOk) return opened;
  const snapshot = opened.value;
  const recorded = await countAndRecordExport(context, snapshot, {
    format: query.format,
    filters,
    from,
    to: to.value,
  });
  if (!recorded.isOk) return recorded;
  return ok({
    status: 200,
    headers,
    stream: streamAuditRecords(context, {
      snapshot,
      filters,
      lineOf: query.format === "ocsf" ? ocsfApiActivityOf : auditExportLineOf,
    }),
  });
}
