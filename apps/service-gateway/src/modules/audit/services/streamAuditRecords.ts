import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { EXPORT_BATCH_SIZE } from "../constants/EXPORT_BATCH_SIZE.ts";
import type { IStreamAuditRecordsArgs } from "../interfaces/IStreamAuditRecordsArgs.ts";
import { listAuditRecordRows } from "../repositories/listAuditRecordRows.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

/** The oldest first order of an export, the id last. */
const EXPORT_ORDER = [
  { field: "startedAt", direction: "ascending" },
  { field: "id", direction: "ascending" },
] as const;

/**
 * Reads the next batch of records from the snapshot, after the cursor.
 *
 * @param input - The snapshot and the filters.
 * @param cursor - The start time and id of the last record streamed, none for the first batch.
 * @returns The rows of the batch, or the failure of the read.
 */
async function readBatch(
  input: IStreamAuditRecordsArgs,
  cursor: readonly string[] | undefined,
): Promise<IResult<IAuditRecordRow[], IRequestError>> {
  return input.snapshot.read((transaction) =>
    listAuditRecordRows(transaction, {
      ...input.filters,
      sort: EXPORT_ORDER,
      ...(cursor === undefined ? {} : { cursor }),
      limit: EXPORT_BATCH_SIZE,
    }),
  );
}

/**
 * Streams the records that match the filters as JSON lines, oldest first,
 * in batches read from the open snapshot the count was read from, so the
 * file holds exactly the records the event counted. The snapshot closes
 * when the stream ends, fails or the client goes away; a batch that fails
 * ends the stream with an error and the client sees a truncated download.
 *
 * @param context - The request's context, for the log line of a failed batch.
 * @param input - The open snapshot, the filters and the line of a record.
 * @returns The stream of JSON lines.
 */
export function streamAuditRecords(
  context: IRequestContext,
  input: IStreamAuditRecordsArgs,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const { snapshot } = input;
  let cursor: string[] | undefined;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const read = await readBatch(input, cursor);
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
      if (rows.length < EXPORT_BATCH_SIZE) {
        snapshot.close();
        controller.close();
      }
    },
    cancel() {
      snapshot.close();
    },
  });
}
