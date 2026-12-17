import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult, RequestError } from "@fundusstack/server";
import type { z } from "zod";
import type { TenantSnapshot } from "../../../shared/database/interfaces/TenantSnapshot.ts";
import { openTenantSnapshot } from "../../../shared/database/openTenantSnapshot.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { exportBatchSize } from "../auditConstants.ts";
import type { AuditRecordFilters } from "../interfaces/AuditRecordFilters.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";
import { invalidQueryError } from "../invalidQueryError.ts";
import { auditExportLineOf } from "../mappers/auditExportLineOf.ts";
import { ocsfApiActivityOf } from "../mappers/ocsfApiActivityOf.ts";
import { countAuditRecords } from "../repositories/countAuditRecords.ts";
import { listAuditRecordRows } from "../repositories/listAuditRecordRows.ts";
import type { exportAuditRecordsQuerySchema } from "../schemas/exportAuditRecordsQuerySchema.ts";
import { auditRecordFiltersOf } from "./auditRecordFiltersOf.ts";
import { canReadAudit } from "./canReadAudit.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { errorFieldsOf } from "../../../shared/telemetry/errorFieldsOf.ts";

type ExportQuery = z.output<typeof exportAuditRecordsQuerySchema>;

/** The oldest first order of an export, the id last. */
const EXPORT_ORDER = [
  { field: "startedAt", direction: "ascending" },
  { field: "id", direction: "ascending" },
] as const;

/**
 * Streams the records that match the filters as JSON lines, oldest first,
 * in batches read from the open snapshot the count was read from, so the
 * file holds exactly the records the event counted. The snapshot closes
 * when the stream ends, fails or the client goes away; a batch that fails
 * ends the stream with an error and the client sees a truncated download.
 */
function streamRecords(
  context: RequestContext,
  input: {
    readonly snapshot: TenantSnapshot;
    readonly filters: AuditRecordFilters;
    readonly lineOf: (row: AuditRecordRow) => unknown;
  },
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const { snapshot } = input;
  let cursor: string[] | undefined;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const read = await snapshot.read((transaction) =>
        listAuditRecordRows(transaction, {
          ...input.filters,
          sort: EXPORT_ORDER,
          ...(cursor === undefined ? {} : { cursor }),
          limit: exportBatchSize,
        }),
      );
      if (!read.isOk) {
        snapshot.close();
        // The answer has started, so the error handler never sees this failure.
        const failure = read.error.cause ?? read.error;
        context.logger.error("audit export failed while streaming", errorFieldsOf(failure));
        controller.error(failure);
        return;
      }
      const rows = read.value;
      const last = rows.at(-1);
      if (last !== undefined) {
        controller.enqueue(
          encoder.encode(rows.map((row) => `${JSON.stringify(input.lineOf(row))}\n`).join("")),
        );
        cursor = [last.startedAt.toISOString(), last.id];
      }
      if (rows.length < exportBatchSize) {
        snapshot.close();
        controller.close();
      }
    },
    cancel() {
      snapshot.close();
    },
  });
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
 */
export async function exportAuditRecords(
  context: RequestContext,
  query: ExportQuery,
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadAudit(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.readAudit]));
  const requested = auditRecordFiltersOf(query);
  if (!requested.isOk) return requested;
  const exportedAt = new Date();
  const from = requested.value.from as Date;
  const to =
    requested.value.to === undefined || requested.value.to > exportedAt ? exportedAt : requested.value.to;
  if (to <= from) {
    return err(
      invalidQueryError([
        { parameter: "filter[from]", detail: "Must be before the end of the range and not in the future." },
      ]),
    );
  }
  const headers = {
    "content-disposition": `attachment; filename="audit-records.${query.format === "ocsf" ? "ocsf." : ""}jsonl"`,
  };
  // A record belongs to the export once it reached its final state by the end of the range.
  const filters: AuditRecordFilters = { ...requested.value, from, to, finishedBy: to };
  const opened = await openTenantSnapshot(context);
  if (!opened.isOk) return opened;
  const snapshot = opened.value;
  const { caller } = context;
  const recordCount = await snapshot.read((transaction) => countAuditRecords(transaction, filters));
  if (!recordCount.isOk) {
    snapshot.close();
    return recordCount;
  }
  const exported = await withTenantTransaction(context, async (transaction) => {
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.audit_records.exported",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: {
        format: query.format,
        from: from.toISOString(),
        to: to.toISOString(),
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
  return ok({
    status: 200,
    headers,
    stream: streamRecords(context, {
      snapshot,
      filters,
      lineOf: query.format === "ocsf" ? ocsfApiActivityOf : auditExportLineOf,
    }),
  });
}
